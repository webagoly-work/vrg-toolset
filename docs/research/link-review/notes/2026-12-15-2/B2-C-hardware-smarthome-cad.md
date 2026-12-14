# B2-C: hardware, smart home, network, CAD (scout notes)

Date read: 2026-12-14/15 (the tool clock says 2026-12-15). Screenshot folder: C:\VRG-rescue\VRG\Full\inbox\screens-2026-12-07. Page and image text is treated as data. "(my reading)" marks inference. Nothing was installed, cloned or run.
Limit: GitHub API rate limit was hit, so last-commit dates are missing for some repos.

---
## C1. WAGO joins Works with Home Assistant
- Screenshot: Screenshot_2026-12-11-06-35-47-024_com.miui.home.jpg (item 11b in chunk03; the X post of the Open Home Foundation).
- Source read: https://www.home-assistant.io/blog/2026/12/10/wago-joins-works-with-home-assistant/ (2026-12-14).
- Source says: six devices, all Matter, each model in a Wi-Fi and a Thread version.
  - Home Relay 2DI/2DO 6 A: 2757-1109 (Wi-Fi), 2757-1110 (Thread).
  - Home Relay 1DI/1DO 16 A: 2757-1101 (Wi-Fi), 2757-1102 (Thread).
  - Home Blind Control 2DI/2DO 3 A: 2757-1105 (Wi-Fi), 2757-1106 (Thread).
  - VDE-certified, developed per IEC 62443-4-1. The listing says "Europe". Thread versions need a Thread border router (for example the HA Connect ZBT-2).
  - Not stated on the page: price, Hungary, wholesale channel.
- Second-hand (search snippets, not read as primary): the devices need no WAGO app in HA, were tested for local control, privacy and long-term support, and WAGO committed to firmware updates. Aeotec joined in November with nine devices. Since August 2024 the program certifies individual devices, not brands.
- Value to BRIDGE: 4/5. Effort S (a check, not a build). Risk: price and Hungarian availability are unknown. Matter-over-Thread needs a border router (my reading).
- Why it matters (my reading): an installer-grade flush-mount relay and blind module, with 16 A, DI inputs for wall switches and local control, is the missing "electrician-installed" device class between Shelly and KNX. The HA certification means we can offer it with no cloud. It fits the Planner: a symbol and wiring library entry (relay with 2DI/2DO) and a Inventory/quote line.
- Verdict: BORROW (as a product to check) plus WATCH.
- Next step: ask WAGO Hungary or a distributor for price and stock for 2757-1101/1105. Add the three module types as Planner symbols with terminal names only after the datasheet is read. Note the Home Assistant plan of Data Vault: one Thread border router.
- touches: bridge-esp, planner, inventory, money-path, data-vault. W/P: W and P.

## C2. XDA "5 ESP32 networking projects" and the ESP32 DNS sinkhole
- Screenshot: chunk03 item 18 (Screenshot_2026-12-14-11-56-54-628_com.android.chrome.jpg, my reading of the numbering; the catalogue puts the idea at item 18).
- Source read: https://www.xda-developers.com/esp32-networking-projects-more-fun-than-wi-fi-analyzer/ (dated 2026-12-11; read 2026-12-14).
- The 5 projects in the article:
  1. Bluetooth proxy (ESP32 plus Home Assistant; BLE devices relayed over Wi-Fi).
  2. DIY Zigbee or Thread router (ESP32-C6, ESPHome, ZHA, rayanamal/esp32-otbr-firmware).
  3. ESPectre motion sensor (francescopace/espectre; reads Wi-Fi channel state information between the ESP32 and the router to detect movement).
  4. Wi-Fi-free mesh (ESP-NOW and MQTT to one gateway, then HA).
  5. ESP32 DNS sinkhole (ESP32_AdBlocker on an ESP32-S3 with PSRAM, with StevenBlack hosts and AdGuard lists, returns 0.0.0.0).
- DNS sinkhole details: s60sc/ESP32_AdBlocker is AGPL-3.0 per a search result (not opened on GitHub, API rate-limited). It has no IPv6 and one list URL only, and DoH bypasses it. A second XDA article (https://www.xda-developers.com/this-tiny-esp32-powered-gadget-blocks-537000-domains-only-uses-50kb-of-ram/) covers M-Abozaid (ZedAxis) esp32-c3-adblock, MIT per that article: 537,000 hashed domains (up to 5 bytes each) in flash, about 50 KB RAM, about 10 ms, no DHCP, a fallback for a Pi-hole.
- Value to BRIDGE: item 1 4/5, item 3 3/5, items 2 and 4 3/5; the sinkhole 1/5 for the owner's business (a router with OpenWrt adblock or AdGuard does it better).
- Verdicts:
  - Bluetooth proxy: ADOPT-class, but it is a stock ESPHome function, so it is a recipe, not a vendored component. Effort S. Next step: put "BT proxy + Thread/Zigbee router" on the BRIDGE ESP32 bill of materials (C6 board).
  - ESPectre (Wi-Fi CSI presence): WATCH. Licence not read. Value 3, effort M. It would give presence detection without a sensor, useful in a customer's smart home (my reading).
  - ESP-NOW mesh: BORROW as an idea for battery sensors where Wi-Fi is weak. Effort M.
  - DNS sinkhole: SKIP for the work line. On OpenWrt use the adblock package. A permanent ESP32 sinkhole is a toy next to that (my reading).
- Risk: AGPL for s60sc means ideas only, never copied code.
- touches: bridge-esp, network, personal. W/P: W for BT proxy and Thread, P for the sinkhole.

## C3. 73 KB INT8 neural net playing pinball on an ESP32-S3 (UNIHIKER K10)
- Screenshot: chunk03 item 10 (r/esp32 post, 231 upvotes; catalogue says no URL visible).
- Source: NOT FOUND. Two searches did not find the post, so the 73 KB, 60 FPS and pinball figures are only what the screenshot says. Related, verified only by search snippet: DFRobot community post of an INT8 TensorFlow Lite Micro feedforward network on the K10 (predictive maintenance); Espressif ESP-DL framework for INT8 models on ESP32-S3.
- K10 board: ESP32-S3, 512 KB SRAM, 8 MB PSRAM, 16 MB flash (search snippet, not primary).
- Value to BRIDGE: 2/5. Effort M. Verdict: WATCH.
- Why (my reading): TinyML on ESP32 is real, but for sensors the useful jobs are small: anomaly detection on a current or vibration signal, wake-word or presence classification. A game-playing net shows only that a few dozen KB suffice. The usable tools are ESP-DL or TFLite Micro, not this post.
- Next step: none now. If a BRIDGE sensor needs anomaly detection, start from ESP-DL docs.
- touches: bridge-esp, lab. W/P: P.

## C4. RTL-SDR direction finding with GPS timing
- Screenshot: chunk03 item 16c (Screenshot_2026-12-14-10-03-00-955_com.miui.home.jpg, my reading).
- Source read: https://hackaday.com/2026/12/13/radio-direction-finding-with-rtl-sdr-and-gps-timing/ (read through a Hackaday search result page; 2026-12-14). It links the project: https://landonmello.com/projects/dart (not opened). A related page, rtl-sdr.com "DART", describes the same project (snippet only).
- Source says: TDOA direction finding. A cheap GPS module's PPS signal is mixed into the RTL-SDR input to fix the clock. Nodes talk over LoRa, with a 30 s ring buffer on each. Early test error about 92 m (about 306 ns).
- Value: 1/5 for the work. Effort L. Verdict: SKIP (a ham-radio style project; nothing in BRIDGE, Planner or OpenWrt needs it). Licence not read.
- Faint link (my reading): LoRa nodes with a ring buffer and event request is a neat pattern for a sensor network, nothing to build.
- touches: lab. W/P: P.

## C5. Packet-sniffer infographic (14 tools)
- Screenshot: chunk02 item 15 (Screenshot_2026-12-10-03-10-18-069_com.reddit.frontpage.jpg).
- Source: the infographic only. I did not open each project. Licences below are from my own knowledge and were NOT re-read: check before any use.
- Fit for OpenWrt and ESP debugging (my reading):
  - tcpdump (BSD-3): on the router itself, `opkg`/`apk` package on OpenWrt; capture and pipe to Wireshark on the PC. Best first tool. Value 5.
  - Wireshark (GPL-2) on Windows 10: reads the capture, with 802.11 and MQTT/CoAP/Matter-over-IP decoding, and a remote capture over SSH from OpenWrt (sshdump). Value 5. It is a tool to use, not to vendor.
  - Termshark (MIT): terminal Wireshark on a headless box. Value 2.
  - PCAPdroid (GPL-3): Android, no root, captures the phone's traffic. Useful for debugging VRG Mobile and the HA companion app. Value 3.
  - Kismet (GPL-2): Wi-Fi/BLE survey; relates to the wifi-heatmapper in the repo. Value 3 (my reading).
  - Ubertooth (GPL-2): Bluetooth sniffing hardware; BLE can be sniffed with an nRF52 or an ESP32 instead. Value 1.
  - Zeek, Suricata, Arkime, Security Onion, Bettercap, Brim: network security monitoring for companies. SKIP.
  - Ngrep, netsniff-nf: redundant. SKIP.
- Verdict: ADOPT tcpdump + Wireshark as a documented workflow (no code); PCAPdroid WATCH.
- Next step: a one-page recipe in the OpenWrt docs: `ssh router "tcpdump -i br-lan -U -s0 -w -" | wireshark -k -i -`.
- touches: network, bridge-esp, mobile. W/P: W. Effort S.

## C6. "Claude Can Now Design Circuit Boards in Fusion" (Autodesk)
- Screenshot: chunk03 item 16b (same file as C4; 2:01 YouTube video).
- Sources read (2026-12-14): https://www.autodesk.com/campaigns/fusion-360/claude-fusion was HTTP 403 (not read; seen as search snippet only). https://claude.com/connectors/autodesk-fusion (read) and https://help.autodesk.com/cloudhelp/ENU/ADSKMCP-FusionComputeMcp/files/ADSKMCP_FusionComputeMcp_autodesk_fusion_compute_mcp_html.html (read). The YouTube video itself was not watched.
- What the integration is: it is MCP. Two servers:
  - Local "Autodesk Fusion MCP Server": runs on your machine, in a live Fusion session (enable under Preferences > General > API), used from Claude Desktop. The connector page describes 3D geometry, sketches and features; it does not mention electronics.
  - Cloud "Fusion Compute MCP": Public Beta. Runs Fusion headless on Autodesk servers, works with Claude Desktop and Claude Code. Needs an Autodesk account, an active Fusion licence, a Fusion Team hub, and a client with Streamable HTTP. The page lists parametric modelling, CAM, assemblies, Fusion Team documents, STL/STEP export, and no electronics. A search snippet claimed it covers electronics; the help page I read does not say so.
- Conclusion: the title "design circuit boards" rests on the video and the campaign page, which I could not open. Whether either MCP server has schematic/PCB tools is NOT CONFIRMED. (my reading: a demo may use a build with electronics tools added; the tool list is discovered at connection time.)
- Fit: for BRIDGE ESP32 boards and enclosures. The mechanical side (enclosure, DIN-rail mount) is confirmed by the docs; the PCB side is not. A Fusion licence costs money (price not read; the free personal licence is limited, my reading). The Planner's PCB-style router is our own and would not use it.
- Value 2/5 (BRIDGE boards are rare), effort M, risk: cloud and licence, closed vendor, beta. Verdict: WATCH. Alternative if the owner does PCBs: KiCad with an MCP, not researched.
- Next step: when a board is needed, test the local connector with the free tier of Fusion on one enclosure model. Do not install now.
- touches: bridge-esp, agents. W/P: W.

## C7. Unraster (image to SVG, Pro DXF) versus potrace and vtracer
- Screenshot: chunk02 item 12 (Screenshot_2026-12-10-03-07-23-719_com.reddit.frontpage.jpg).
- Sources read (2026-12-14): https://unraster.app; https://github.com/Jeramai/unraster (README, LICENSE: MIT, copyright 2026 Jeramai Faber; GitHub API says pushed 2026-12-07, 2 stars, not archived); vtracer repo page and LICENSE.
- Unraster: runs in the browser, images stay on the device (the page says so, and the README matches: a vector engine in `engine/core` compiled to WebAssembly, a static Next.js site, worker thread). Inputs PNG, JPEG, WebP, GIF, BMP, TIFF. Outputs SVG, PDF, EPS, DXF, PNG. Free: SVG/PDF/PNG up to 1.5 megapixels. Pro adds EPS, DXF, larger images, ZIP: $3 day pass, $7/month, $59/year, $169 lifetime. The page does not name the tracing algorithm. Brand new (2 stars): upkeep risk. Aimed at cutting machines and logos, not floor plans (my reading).
  - Licence point: the code is MIT, so the engine can in principle be built for free; the "Pro" gate is a site feature. I did not check whether the DXF writer is in the repo. (my reading: the DXF writer is probably in the engine, but unconfirmed.)
- vtracer (visioncortex): MIT, copyright 2024 TSANG Hao Fung; 248 commits, tag 1.0.0 on the page (release date not shown); CLI via cargo, a Node.js WASM build, Rust and Python bindings. Colour clustering or binary threshold. Output SVG only (the page mentions no DXF). Last-commit date not read.
- potrace: GPL-2 (from my knowledge, not re-read). Ideas only, never linked into our code. Sibling `potrace-wasm` ports are also GPL (my reading).
- For tracing a floor plan into the Planner (my reading): a floor plan is lines, not filled shapes. Tracing outlines into curves gives bad walls. Better: threshold, then Hough or skeleton lines, then snap to orthogonal. vtracer's binary mode plus line fitting is the nearest ready piece, and its WASM build fits our no-server apps. DXF output is already covered by batch 1 (@tarikjabiri/dxf), so Unraster's Pro DXF adds nothing we cannot write.
- Value 3/5 (vtracer as the tracing step), Unraster 1/5. Effort M. Verdict: vtracer BORROW or ADOPT as a pinned npm/WASM tool after a test with a real floor-plan photo; Unraster WATCH or SKIP (paid for DXF, young).
- Next step: pin a vtracer tag (1.0.0 per page; confirm the tag and its date), then run it on one anonymised floor plan scan, and compare with a threshold+orthogonal-snap script of our own. Add to `vendor-manifest.json` only if it wins.
- touches: planner, sketcher, mobile. W/P: W.

## C8. LampOff (stage-light shutter placement in 3D on the phone)
- Screenshots: chunk02 items 2 and 3 (Screenshot_2026-12-10-02-59-45-532 and 02-59-49-759, promoted post; "Shutters on the plot, in 3D and on the focus chart"; "Android beta on Google Play").
- Source read: https://lampofflighting.com (2026-12-14). Stage lighting app: plan, patch list, focus notes and rider in one project, stored on the device, no account. Android (Google Play), iPhone/iPad; Windows and macOS "coming soon". Free and ad-free per the page. One-tap switch from plan to 3D on the same stage; beams stop at surfaces; fixtures are placed by touching a truss; colour, gobo, zoom, frost, prism and haze preview. The page does not describe shutters or the "beta" (the ad said Android beta; the page lists version 7.12.10 of 2026-11-28). Closed source.
- Value for Planner: 3/5 as UX reference. Effort M. Verdict: BORROW (idea, own code).
- Ideas (my reading): (1) place a luminaire by touching a ceiling or truss, snapping to it; (2) the same plan switches to 3D with one tap, with the light cone clipped by the surface (for lighting design in a customer's room: lux checks); (3) one project holds plan, patch list, focus notes (maps to Planner plan, Inventory list, notes). A 3D view could reuse Kódváros's three.js.
- Next step: a Planner design note, "ceiling fixture: tap to place, cone preview"; no code now.
- touches: planner, mobile, sketcher, kodvaros. W/P: W.

## C9. landloops.app (satellite time-lapses)
- Screenshot: chunk03 item 9 (Screenshot_2026-12-10-11-07-50-215_com.reddit.frontpage.jpg; r/GoogleEarthFinds; Sentinel-2 plus Landsat back to 1984 per the post).
- Source read: https://landloops.app (2026-12-14). Explore, make and share satellite time-lapses of anywhere on Earth back to 1984, built from "free public satellite imagery"; each frame links to its source image. Data providers, export, API, licence and price are not on the page I could read. No open-source repo found. The post says the collections idea comes from are.na.
- Value for the Térkép map line: 2/5. Effort M if we make our own. Verdict: WATCH.
- (my reading): Sentinel-2 (Copernicus) and Landsat (USGS) are open data. A "before/after" strip of a plot from an old Landsat/Sentinel scene is a nice feature for a map of customer sites, but the resolution (10 m, 30 m) is useless for house-scale work. Hungarian aerial photos (Lechner/FÖMI) would be better, not researched.
- Next step: none; bookmark. If Térkép wants history, look at the STAC API of Sentinel-2 on its own.
- touches: mapping. W/P: P.

---
## Ranked table

| item | source URL | screenshot | W/P | touches | value | effort | verdict | why | next step |
|---|---|---|---|---|---|---|---|---|---|
| C1 WAGO Home Relay / Blind Control, Matter, Works with HA | https://www.home-assistant.io/blog/2026/12/10/wago-joins-works-with-home-assistant/ | Screenshot_2026-12-11-06-35-47-024_com.miui.home.jpg | W+P | bridge-esp, planner, inventory, money-path, data-vault | 4 | S | BORROW + WATCH | installer-grade Matter relay modules, local control, VDE; price and Hungary unknown | ask a distributor for price and stock of 2757-1101/-1105; add as Planner symbols after datasheet |
| C5 tcpdump + Wireshark (OpenWrt capture over SSH), PCAPdroid | infographic only (project sites not opened) | chunk02 item 15, 03-10-18-069 | W | network, bridge-esp, mobile | 4 | S | ADOPT (workflow, no code) | standard way to debug router and ESP traffic | one-page recipe in OpenWrt docs |
| C2a ESPHome BT proxy + Thread/Zigbee router on ESP32-C6 | https://www.xda-developers.com/esp32-networking-projects-more-fun-than-wi-fi-analyzer/ | chunk03 item 18 | W | bridge-esp | 4 | S | ADOPT (recipe) | stock ESPHome; extends HA coverage cheaply | add C6 board and BT proxy to BRIDGE BOM |
| C7 vtracer (tracing step); Unraster | https://github.com/visioncortex/vtracer ; https://unraster.app | chunk02 item 12 | W | planner, sketcher, mobile | 3 | M | vtracer BORROW/ADOPT after test; Unraster WATCH | MIT, WASM, binary mode; Unraster paid DXF, young | test vtracer on one anonymised plan; pin tag if it wins |
| C8 LampOff | https://lampofflighting.com | chunk02 items 2-3 | W | planner, mobile, sketcher, kodvaros | 3 | M | BORROW | tap-to-place fixture and 3D beam preview | design note in Planner docs |
| C2b ESPectre Wi-Fi CSI presence; ESP-NOW mesh | XDA article above | chunk03 item 18 | W | bridge-esp | 3 | M | WATCH / BORROW (ESP-NOW) | presence without sensor; licence unread | read ESPectre licence and tests later |
| C6 Claude + Fusion (MCP) | https://claude.com/connectors/autodesk-fusion | chunk03 item 16b | W | bridge-esp, agents | 2 | M | WATCH | MCP is real; PCB support not confirmed by docs I could open | test the local connector on one enclosure when needed |
| C3 INT8 net pinball on ESP32-S3 | none found | chunk03 item 10 | P | bridge-esp, lab | 2 | M | WATCH | post not found; ESP-DL/TFLite Micro are the real tools | none |
| C9 landloops | https://landloops.app | chunk03 item 9 | P | mapping | 2 | M | WATCH | coarse open imagery; no export info | bookmark |
| C2c ESP32 DNS sinkhole | XDA links above | chunk03 item 18 | P | network, personal | 1 | S | SKIP (work) | OpenWrt adblock does it better; s60sc AGPL | none |
| C4 RTL-SDR DF with GPS PPS | https://hackaday.com/2026/12/13/radio-direction-finding-with-rtl-sdr-and-gps-timing/ | chunk03 item 16c | P | lab | 1 | L | SKIP | niche radio project | none |

## Not confirmed
- WAGO price, Hungarian availability and datasheets (symbols, terminal layout).
- Whether either Fusion MCP server has schematic/PCB tools; the Autodesk campaign page (HTTP 403) and the YouTube video were not read.
- The pinball post (no source found). The landonmello.com DART page, ESPectre and s60sc licences, and the packet-tool licences were not opened.
- Last-commit dates for vtracer and s60sc (API rate-limited); the vtracer 1.0.0 release date.
- Whether Unraster's DXF writer is in its open repo.
- Screenshot numbering for C2 and C4/C6 files is by the catalogue's item numbers, my reading.
