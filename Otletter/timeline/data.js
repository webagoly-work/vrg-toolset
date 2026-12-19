// VRG idea timeline — the dataset. build.js lays it out for the VRG MindMap.
//
// Node row: [id, lane, date, type, title, brief, evidence, fate]
//   type  B = anchor: built (tool / feature / engine / firmware)
//         D = anchor: document (plan, build pack, research note, design)
//         I = inferred step (motivation / need / idea) — placed between anchors, not evidenced
//         X = idea written down, never built (dormant)
//         Q = open question: the link is not visible in the record, the user is asked
//   date  YYYY-MM-DD; a leading ~ marks an inferred date
//   fate  optional: what later happened to the idea (forked, merged, absorbed, parked)
//
// Link row: [from, to, kind, inferred?]
//   kind  dev = develops into · fork = branches off · merge = merged / absorbed into
//         trig = triggered (a need surfaced by the earlier point) · feed = data or tech reused
//         meth = a way of working carried over · look = visual language carried over
//
// Evidence is a commit hash in vrg-toolset, a doc path, or a memory note (mem:).
// Since 2026-12-19 the dataset lives in Otletter/timeline/ and covers 2026-08-14 → 2026-12-19 (copied from
// notes/idea-timeline, which stays as it was on 2026-11-02). Rows after 11-01 may cite other repos by name.

const LANES = [
  ['o', 'Origins + ways of working', 'Where the work comes from, and the working methods that spread across every lane.'],
  ['p', 'Planner — core', 'The drawing tool: the trunk that most ideas grow out of.'],
  ['w', 'Planner — wiring + routing', 'From hand-drawn paths to an engine that routes, sizes and counts.'],
  ['m', 'Money path', 'Pricing real jobs: estimate → portable quote kit → delivered Tervezet documents.'],
  ['s', 'Materials + stock', 'What gets bought: installation material, hobby electronics, third-party code.'],
  ['b', 'BRIDGE smart home', 'The smart-home system: architecture, standards, catalogue, products.'],
  ['h', 'Hardware + firmware', 'ESP32 / CYD devices that act as remotes, consoles and kits.'],
  ['c', 'Client-facing look', 'How the work is shown to clients: look, preview, brochure.'],
  ['i', 'Infrastructure + front doors', 'Repo, launcher, drive layout, sharing, the phone and the field console.'],
  ['k', 'Kódváros + Mélyvíz', 'The repo seen as a city, then a live workspace; the style born there.'],
  ['r', 'Knowledge + research', 'Notes, the MindMap itself, and "understand it, then build our own" studies.'],
  // added 2026-12-19 (Ötlettér P1, devline Dune): lines of work that had no home before
  ['f', 'VRG Mobile + Sketcher (field)', 'The phone grows from a remote into the field kit: survey, photos, measuring, maps, camera.'],
  ['a', 'VRG Asztal + control', 'One desk over every tool, then a control field for many AI sessions at once.'],
  ['n', 'Night runs + Dev Night', 'Work that runs while the Founder sleeps: night drivers, then Tower and its devlines.'],
  ['v', 'Data Vault', 'Every unit of the work as a cell: a library that agents and the phone can read.'],
  ['l', 'Living line', 'The work shown as something alive: sessions and commits as automata, then a 3D sandbox.'],
];

const NODES = [
  // ---------------------------------------------------------------- origins
  ['o1','o','~2026-08-15','I','Electrical installation work','Daily villanyszerelés planning and quoting done by hand → the need for your own tools.','inferred root'],
  ['o2','o','2026-09-16','D','Decompose + checkpoint','Rule: big requests are split into phases, with a check-in midway and a stop before design-heavy work.','mem:feedback-decompose-and-checkpoint'],
  ['o3','o','2026-10-06','D','WP build-pack method','Big draft → contract + catalogues + work packages + decision pack, so cheap models build and a strong one verifies.','0bb8138 docs/stack','Spread to almost every later round'],
  ['o4','o','2026-10-07','I','Cheap-builder loop dropped','"Finish the job yourself": C1–E5 are built in the main session. The pack stays as the spec.','mem:feedback-wp-build-pack-method','Method kept, builder loop abandoned'],
  ['o5','o','2026-10-10','D','GO codephrases','A session starts from a GO-*.md brief (R1010, FRAME …), so work can be handed between sessions.','266a31c, f2d349f'],
  ['o6','o','2026-10-14','D','Second-account hand-off','The object line-art kit is drawn by a second account outside the repo. Later: GO SUI and GO LIVE.','mem:project-objart-handoff-kit'],
  ['o7','o','2026-10-23','D','GO MAIN — one main','Runbook that consolidates every line onto main; worktree lines retired 10-24.','0be1425, e09c7f1','Absorbed the parallel worktree lines'],
  ['o8','o','2026-10-30','B','GO HK housekeeping','GO files consolidated: 8 live codephrases, old ones archived, main pushed.','e654103'],
  ['o9','o','~2026-10-30','I','Need: usage window is the limit','The Pro plan\'s 5-hour window, not ideas, becomes the bottleneck → scripts before models.','mem:project-vrg-council'],
  ['o10','o','2026-10-31','B','VRG Council','Founder + Bernard the Hand + persona seats, strong models plan, cheap ones construct; briefs + gate.','3db81b0','Seats became the Delos staff (12-05); building moved to Dev Night devlines (12-12)'],
  ['oq1','o','~2026-10-30','I','Need: on-ramp to agentic work','Your answer (Q9 B): the build-pack method matured into an on-ramp to agentic, multi-agent workflows.','inferred'],

  // ---------------------------------------------------------------- planner core
  ['pi','p','~2026-08-18','I','Need: draw the Domoszló job','A job needs a plan you can draw, count and price → a single-file planner.','inferred'],
  ['pq1','p','~2026-08-20','I','Born for the DM1 house','Your answer (Q1 A): the Domoszló Planner was made for the DM1 house, which returns as a job on 10-30.','inferred'],
  ['p0','p','2026-08-24','D','Domoszló Planner 1.0','Already shipped as one 410 KB HTML; the review counts 415 functions and 232 draw() calls.','docs/planner_1.0_review.md','Renamed Varler Planner; the spaghetti it measured shaped every later tool'],
  ['p1','p','2026-08-25','D','Planner 2.0 architecture','Tool taxonomy, tool pages and a phone protocol. Design only, "to be argued with".','docs/2_0_architecture.md'],
  ['p2','p','2026-09-01','D','QR subsystem','QR engine + relay-backed on-site targets: the first sketch of a phone link.','docs/qr-subsystem.md','Grew into PLANNER_LINK + the phone relay'],
  ['p3','p','2026-09-16','B','Room numbering','Devices belong to rooms and get display refs from a template (1.02-D1); ids never change.','spec-20, mem:project-planner-room-numbering'],
  ['p4','p','2026-09-26','B','Xbox controller','Plan control with a gamepad and an action wheel, built in a cloud session.','a475317','Merged into planner-stack 10-11; the wheel reused in WF'],
  ['p5','p','2026-09-30','B','Duplicate-id repair','copyRecord + repairDupIds, found because NV4 had device D131 three times.','37ac4b1'],
  ['p6','p','2026-10-06','B','Layer model v2','Layer panel and layer operations: the base the Stack needs.','58c3ecc, 552148c'],
  ['p7','p','2026-10-07','B','BRIDGE Stack in the Planner','22 WPs: Szerkezet → Jelölés → Hardver → BASE → Csatorna, auto-fill, channel fill, cabinet.','d5cbf43 … 4862632'],
  ['p8','p','2026-10-10','B','Round R1010','18-item draft → U1–U7 + G1: keys, panels, select aura, hidden = untouchable.','da18f08'],
  ['p9','p','2026-10-10','B','Portals + Silver Rail','Portals, rails, cluster boxes, ideal spots and the Extrák layer, the same day as IDEA-003.','5eac354'],
  ['p10','p','2026-10-11','B','Branch consolidation','Every dev line, the Xbox controller included, merged into planner-stack.','f485a1d, mem:project-branch-consolidation-1011','Later absorbed into one main (GO MAIN)'],
  ['p11','p','2026-10-11','D','Views plan V0–V16','Flat / 2.5D / client exploded families, prototyped on a P33 axo.','docs/views'],
  ['p12','p','2026-10-14','B','Views V1–V9c','Camera presets, cutaway, axo explode, object line-art, ISO plan sheet.','7c19c0a, 87aa5ba, 5ee8b1e, 14a7c2a'],
  ['p13','p','2026-10-14','B','Workflow round (WF)','The fast P33 way woven into the standard workflow: room pen, Vezethető fal, workflow bar.','6a3a908'],
  ['p14','p','2026-10-16','B','UI tidy T1–T8','"Buttons work half the time" = non-exclusive sub-tools → one tool controller, one navigator.','4508371'],
  ['p15','p','2026-10-16','D','Simplified UI pack','S0–S7 for a parallel session; S0–S6 built on planner-sui by the second account.','4508371, 751eb9f','Parked 10-24, merged into main 10-30'],
  ['p16','p','2026-10-18','B','Födém · Igénylista · Házimozi','3D slab, a counted per-room needs list, and a home cinema layer.','2447365, 987b92a'],
  ['p17','p','2026-10-17','B','dash-link (CYD feed)','Planner snapshot + dash commands over PLANNER_LINK, for the CYD desk dashboard (committed 10-22).','bf50e01'],
  ['p18','p','2026-10-22','D','Topology View pack','13 WPs for a topology view of the installation.','0424485','Rebased onto the up-tree and filed under GO ROUTE 10-29'],
  ['p19','p','2026-10-22','D','Planner MCP pack','The ACTIONS registry as an MCP command surface; analysis only.','75ebcc8','Dormant until 12-09: updated for the shared core and the wiring passes (261f3a6e)'],
  ['p20','p','2026-10-23','B','Chase quantities','Wall chases (véset) modelled in mm; priced metres come from the union of runs.','4647c37'],
  ['p21','p','2026-10-26','B','Villany Stack','The Stack idea applied to plain mains: V1–V8, IP44, Veszélyérzékelők.','afd6d59, a5c684e'],
  ['p22','p','2026-10-28','B','Mélyvíz Planner chrome','Shell skin + Megjelenés toggle; inline colours through shared tokens (P6b).','fb7c2c0, 34d41f1'],

  // ---------------------------------------------------------------- wiring
  ['w1','w','2026-09-16','D','Wiring pipeline vision','Ghost route tool, Path → Védőcső/Csatorna, staged Behúzás, sizing plugin.','mem:project-planner-wiring-pipeline','Workshop only; the ideas resurface in GO WIRE'],
  ['w2','w','2026-09-24','B','Circuit endpoints + auto-snap','Endpoint marking, room auto-clip and auto-link, snapping while drawing.','ae66366'],
  ['w3','w','2026-10-09','D','Routing workshop','Golden / silver / bronze paths, wall zones, string circuits, P33 test plans v1/v2.','7764b36'],
  ['w4','w','2026-10-12','B','Erősáram baseline engine','The P33 sketch → service points, trunk 2600 / distribution 2450, conduit sizing, takeoff.','mem:project-mains-baseline'],
  ['w5','w','2026-10-12','B','SELV layer engine (v2)','Every BRIDGE layer added on the baseline: 46 SELV endpoints, shared routes.','mem:project-p33-v2-prep'],
  ['w6','w','2026-10-18','D','Wireway audit','Subsystem audit + your dual routing model; top-10 fixes.','a3ce63c, f2d714a'],
  ['w7','w','2026-10-19','B','Wireway T0–T6','Up field (betáp-fa), engine fits your up-tree, socket chains, chain tool, drawn routes.','1c1510f … 7a99e0c'],
  ['w8','w','2026-10-26','B','Practice apartment','Gyakorló lakás for wireway hand work, later fully stacked with Villany + BRIDGE.','99a55d6, 725f2cc'],
  ['w9','w','2026-10-29','D','Money-path audit','Traces the whole chain: sketch → wireways → quantities → price.','f20f312'],
  ['w10','w','2026-10-29','D','GO ROUTE','New wiring features on a real job basis, with PCB-style autoroute.','51654da, f67895f'],
  ['wq1','w','~2026-10-28','I','Need: the Budakalász job','Your answer (Q7 B): the Budakalász job needed real routing, so PCB-style autoroute came in.','inferred'],

  // ---------------------------------------------------------------- money path
  ['m0','m','2026-09-17','B','Calculators','LED and panel calculators were in the USB toolset from the first import.','35305ff'],
  ['m1','m','~2026-09-21','I','Need: price a panel flat fast','A real request: Névtelen 4, a lived-in 62 m² panel flat, full rewire.','mem:project-nv4-panel-pricing'],
  ['m2','m','2026-09-28','B','NV4 cost estimate','Norm-hour engine, panelkocka tier zones; Offer A finalised 09-30.','mem:project-nv4-panel-pricing'],
  ['m3','m','2026-10-11','D','Varler Workflow Kit','The NV4 workflow extracted into a portable, self-instructing kit: question funnel → golden PDFs.','mem:project-varler-workflow-kit'],
  ['m4','m','2026-10-12','B','P33 Tervezet v1','First real kit job: 3 715 000 payable, 12 PDFs, 0 FAIL.','mem:project-p33-koltsegvetes-job'],
  ['m5','m','2026-10-12','B','P33 v2 (+ BRIDGE layers)','The same flat with every BRIDGE layer prepared: ≈ 5 175 000, security as an option.','mem:project-p33-v2-prep'],
  ['m6','m','2026-10-14','B','Kit funnel v1.2','P33 lessons L-1…L-18 answered and folded back; NV4 28/28.','mem:project-varler-workflow-kit'],
  ['m7','m','2026-10-26','B','Market preset + labour band','Calculator learns the market price band; vrg-piacmérő agent.','8060061'],
  ['mq1','m','~2026-10-25','I','From the P33 + NV4 prices','Your answer (Q10 A): the market band came from the P33 and NV4 pricing.','inferred'],
  ['m8','m','2026-10-30','B','DM1 temporary supply','Domoszló building-site supply Tervezet: ≈ 384 000, switch option +10 000.','mem:project-dm1-ideiglenes'],

  // ---------------------------------------------------------------- materials
  ['s0','s','2026-09-17','B','BuildTree (Modder)','Hobby-electronics stock list, already in the USB toolset.','35305ff'],
  ['s1','s','~2026-09-18','I','Need: one material database','Material facts are scattered over Daniella order emails and PDFs.','mem:project-vrg-inventory'],
  ['s2','s','2026-09-20','B','VRG Inventory','221 items, vendor-neutral schema, modular source → single-file dist.','6a2ddc7'],
  ['s3','s','2026-09-20','B','Vendor manifest + fetch','Third-party code pinned and fetched with hashes, a VRG Vendor page.','9a92e57, f129fef'],
  ['s4','s','2026-09-24','X','Elosztó DIN-rail app','Drag-drop DIN-rail board builder at true size, fed by Inventory + Planner MCB codes.','mem:project-eloszto-din-rail-app','Dormant idea'],
  ['s5','s','2026-09-25','D','BuildTree ≠ Inventory','Correction: Modulshop invoices go to BuildTree, Inventory stays installation material.','mem:project-vrg-buildtree','Fork: two stock lists for two worlds'],
  ['s6','s','2026-10-13','B','BuildTree idea variants','Idea variants, full stock export, EXPLORE-001/002.','698a695'],
  ['s7','s','2026-10-19','B','Vendor: CAD + Open MCT','CADCraft, SolidCraft, USD BRep and Open MCT vendored as research sources (committed 10-22).','50ec71b'],

  // ---------------------------------------------------------------- BRIDGE
  ['bq1','b','~2026-09-10','I','From the hobby electronics','Your answer (Q2 C): BRIDGE grew out of the hobby-electronics line, not a client request.','inferred'],
  ['b0','b','~2026-09-12','I','Idea: own smart-home system','BRIDGE / OmniComm architecture written in chats (BRIDGE-ARCH-00N).','mem:project-bridge-smart-home'],
  ['b1','b','2026-09-21','D','BRIDGE sources collected','Every known file gathered into one folder; five documents missing.','mem:project-bridge-smart-home'],
  ['b2','b','2026-10-05','D','BRIDGE docs in the repo','Design documentation + session primer move into vrg-toolset.','858b218'],
  ['b3','b','2026-10-06','D','P33 = first BRIDGE site','Views T2/T8, cabinet + supply, RBX positions, Thread border router.','729b57a, 8e0c82d'],
  ['b4','b','2026-10-07','X','P33 questions parked','Flush-mount BASE, health and accident sensing, home server minimum.','mem:project-bridge-p33-open-questions','Parked: "we deal with these later"'],
  ['b5','b','2026-10-10','D','SmartFrame IDEA-003','Ajtó / Portál / SmartFrame vocabulary, gold / silver / bronze node tiers.','df2a1b4'],
  ['b6','b','2026-10-10','D','Feature round K34–K43','Water guard, leaving check, energy, shading, notifications that find the person.','mem:project-bridge-feature-proposals'],
  ['b7','b','2026-10-14','B','Smart-home catalogue','09_catalogue JSON: devices, mono sensors, Tuya categories; HMI → CONTROL.','c0b0cd3'],
  ['b8','b','2026-10-14','B','CoreRef','Offline ESPHome / HA reference at pinned releases; every VRG database can be checked against it.','c815fb0'],
  ['b9','b','2026-10-14','D','Standards STD-001-A2, STD-009','Layer wiring reference; shading + passive climate.','50ce586'],
  ['b10','b','2026-10-14','D','K33 media wall (P33)','A media wall on the P33 upper wall and bedroom face.','57a6785'],
  ['b11','b','2026-10-20','D','Open MCT console study','Verdict: a BRIDGE installer console; the Planner exports its dictionary.','mem:project-openmct-console','Dormant; kept as an empty Konzol slot in Kapu'],
  ['b12','b','2026-10-21','D','Media Wall MW-001','One carcass, three tiers (Classic / Ready / BRIDGE): a sellable product.','16347d0'],
  ['b13','b','2026-10-26','D','STD-010 ambiance + Effect Box','Ambiance lights and the Effect Box, outline.','0bd613b'],

  // ---------------------------------------------------------------- hardware
  ['h1','h','2026-10-01','D','Site Pager','Carried ESP32-S3 + nRF905 pager with a relay module, two units.','mem:project-site-pager','Kept adjacent to BRIDGE, not absorbed'],
  ['h2','h','2026-10-09','D','CYD program triage','Downloaded repos sorted by licence and source: Launcher + smartdisplay chosen.','mem:project-cyd-esp-collection'],
  ['h3','h','2026-10-09','D','S3 library shortlist','Vetted shortlist; finds that RadioLib has no nRF905.','mem:project-s3-module-projects'],
  ['hq1','h','~2026-10-12','I','Need: a general macro pad','Your answer (Q3 B): the Knob Pad was meant as a general macro pad, not a Planner remote.','inferred'],
  ['h4','h','2026-10-13','B','VRG Knob Pad','S3-Zero, 3 encoders, USB HID + web config; compiles, never flashed.','4383d88','Dormant; the macro pad role went on in the CYD macro sets'],
  ['h5','h','2026-10-16','D','Visual Base + Topology Starter','Photo-faithful S3 IO-board SVG, 252 visuals, a dev-board module list.','mem:project-vrg-visual-base'],
  ['h6','h','2026-10-17','B','Planner CYD dashboard','Touch panel on the desk: phases, devices, clock, macro sets; joins the phone relay as role cyd.','dbb1eb9'],
  ['h7','h','2026-10-18','B','Board Console','Control page for the universal S3 dev board: connectors, conflicts, board_pins.h, live agent.','25e85b5, 3251b88'],
  ['h8','h','2026-10-26','D','GO OPENWRT','OpenWrt on the TL-WR1043ND; later a router USB phone-wake note.','93b98be, 12ff79d'],
  ['h9','h','2026-10-29','B','ServiceKit + CYD + Phone','Share-drop kit, a CYD build, and the phone as a CYD controller + kit deployer.','8184854, 323008b'],

  // ---------------------------------------------------------------- client look
  ['c1','c','2026-10-07','D','Westworld look → Title Card','Own wordmark and free fonts in a Mesa "stack levelled" feel: the VRG Title Card design system.','mem:project-client-preview-and-brochure'],
  ['c2','c','2026-10-07','B','Client preview (WebGL)','Preview model in the Planner + WebGL viewer shell: spin, room halo, circuit light-up, tour.','1d5569a'],
  ['c3','c','2026-10-07','X','BRIDGE brochure','Short, light, philosophy not manual, explained through P33.','mem:project-client-preview-and-brochure','Planned, not built'],
  ['c4','c','2026-10-07','D','Own illustrations rule','Collected photos are not yours → draw matching illustrations for client material.','mem:feedback-own-illustrations-not-collected-images'],
  ['c5','c','2026-10-26','D','Kit overview diagram','The Workflow Kit drawn as one SVG.','2d0d20b'],

  // ---------------------------------------------------------------- infrastructure
  ['i1','i','2026-09-17','B','USB toolset → GitHub','The portable toolset becomes the private vrg-toolset repo, so cloud sessions can work on it.','35305ff'],
  ['i2','i','2026-09-21','B','START.cmd + VRG-DE','One umbrella launcher over the environment, plus a rule and a checker to keep it current.','9996b60, 0e8c30a'],
  ['iq1','i','~2026-10-20','I','Need: open the work to a colleague','One trusted colleague: GitHub for code, OneDrive for big files, one front door.','mem:project-vrg-kapu'],
  ['i3','i','2026-10-21','B','VRG Kapu','Business Topology board, GitHub identity, signed allowed list, editor, work log, companion.','0d5cd62 … 712b9e8'],
  ['i4','i','2026-10-21','B','Anonymiser','Client job codes swapped for neutral ones before the invite.','b76cc45, 6b7eb03'],
  ['i5','i','2026-10-26','B','Kapu → access page only','The board shrinks to the access page; folders and localhost go to the START menu.','87f2fca','Overshadowed: Kódváros took its see-everything role'],
  ['iq2','i','~2026-10-25','I','Kódváros took see-everything','Your answer (Q5 A): Kódváros took over the see-everything role, so Kapu shrank to an access page.','inferred'],
  ['i6','i','2026-10-27','B','H: re-root + one launcher','One work root and one personal root; launcher/vrg-menu.json is the only registry.','3932351, aeca63a'],
  ['i7','i','2026-10-29','B','BACKUP to a bare repo','Sync, integrity check and restore; the old mirror retired.','mem:project-h-drive-reroot'],
  ['iq3','i','~2026-10-26','I','Need: drive the PC from the sofa','Your answer (Q6 C): a sofa-to-PC need, the phone as the remote.','inferred'],
  ['i8','i','2026-10-27','B','Légegér (AirDeck)','The phone as a gyro air mouse and app controller.','5366ba3, 7222dc8','Became the first feature of VRG Mobile; D-198 (12-17): it becomes the unified controller'],
  ['i9','i','2026-10-29','B','VRG Mobile','Companion app shell: pairing, GitHub sign-in, notes, file board, Gömb.','a898e89 … 5bfa6c0','Grew into the field line: WPs M5 … M78 by 12-17'],
  ['i9b','i','2026-11-01','B','Mobile M14: Gömb','The Solomon sphere, one swipe right of the phone home screen.','5bfa6c0'],
  ['iq4','i','~2026-10-31','I','Need: on site + dev on the go','Your answer (Q8 A): a console for real jobs on site, plus dev work on the go.','inferred'],
  ['i10','i','2026-11-01','B','Varler Console','Electrician\'s field console PWA + pocket dashboard + live agent trace.','95c3e5d, 3b257be, 4567276','PWA + APK scaffold 11-02, session pings 11-14 (ecf7edc2); no later commits'],

  // ---------------------------------------------------------------- Kódváros
  ['kq1','k','~2026-10-21','I','Need: lost track of the repo','Your answer (Q4 C): the repo had grown too big to keep track of, so see the code as a city.','inferred'],
  ['k1','k','2026-10-22','B','Kódváros city','git → city.json: a treemap of buildings, night look, replay, lenses, roads, tours.','38ee8e5 … f9008e3'],
  ['k2','k','2026-10-23','B','Session replay + MCP server','Replays agent sessions in the city; the city answers over MCP.','50940d4, f76d9da'],
  ['k3','k','2026-10-26','B','Live workspace KV-01…16','Companion server, menus, Claude tabs, hooks, fences, jobs, health, git as metro lines.','7b39857 … 5f1a07b'],
  ['k4','k','2026-10-26','B','Land + GitWorld','Places on hex slots, Erőmű, Pályaudvar, ships and trains, the GitWorld planet.','a3b7b5a, 1bec540'],
  ['k5','k','2026-10-26','B','Probe + ETW sidecar','Open programs rise around Erőmű; exact cargo per process.','0ef5900, 84b255d'],
  ['k6','k','2026-10-27','B','Wallpaper + overlay','The Land behind the desktop icons, an Electron overlay on Ctrl+Alt.','ad3b93a, 1419e33'],
  ['k7','k','2026-10-27','D','Mélyvíz style rollout','The style born in Kódváros put on the dev-side apps through one shared file.','250b235, f058e6f, 4da1fe6'],
  ['k8','k','2026-10-31','B','Gépország','The island as its git history; every drive as an estate; disk and traffic per program.','76114f4 … bb8b488'],
  ['k9','k','2026-11-01','B','Agent trace in the city','The Console\'s live agent trace drawn in Kódváros too.','3b257be'],

  // ---------------------------------------------------------------- knowledge
  ['r0','r','2026-09-11','B','Varler MindMD','"Kapcsolt jegyzetvászon": a linked note canvas, the MindMap\'s ancestor.','MindMap/varler_mindmd2.html','Absorbed into the VRG MindMap'],
  ['r1','r','2026-09-16','B','VRG MindMap A–E','Themes, action registry, coloured layers, layer-bound items, the RNA helix model.','mem:project-vrg-mindmap','Its idea log stalled at 11-01; folded into the Ötlettér plan 12-19'],
  ['r2','r','2026-09-21','B','Borrowed from jsMind + mind-elixir','Indexed lookups, bendable connections, edge styles.','10a57b6, 3c67af2, aa35f7e'],
  ['r3','r','2026-10-19','D','CAD sources study','CADCraft / SolidCraft / USD BRep: DXF, rooms from walls, snap; the Planner has no MCP.','mem:project-cad-sources-planner-mcp'],
  ['r4','r','2026-10-20','D','REA study','Reverse Engineer Anything: no Xtensa support; its MCP contract is worth borrowing.','mem:project-rea-research'],
  ['r5','r','2026-10-23','D','FLIP fluid spike','A clean-room fluid sim; best idea for us is spatial-hash label de-collision.','mem:project-flip-fluid-research','Dormant'],
  ['r6','r','2026-10-23','D','Sweep-cut chase note','A Fusion sweep → cut frame read as a wall chase + box pocket.','mem:project-chase-sweep-cut'],
  ['r8','r','2026-10-27','B','Mélyvíz in MindMap + BuildTree','The new style becomes the default theme of both apps; colour stays owned by the shared palette.','250b235, f058e6f'],
  ['r7','r','2026-11-01','B','Solomon','Three-signal check over the knowledge base, shown as the Gömb on the phone.','977c8f0','One review round 11-16 (05aafe91); the VRG Stack became the main knowledge map'],

  // ================================================================ 2026-11-01 → 2026-12-19
  // Added by the Ötlettér P1 devline (Dune, 2026-12-19). Evidence: vrg-toolset commit hashes unless a repo name
  // precedes them (data-vault-lf, living-space3d, torony, vrg-share); state/<night>/… = the Dev Night state folder.
  // Personal lines and client jobs are left out on purpose.

  // ---------------------------------------------------------------- origins (cont.)
  ['o11','o','2026-11-14','D','Council debate protocol','Seat debates with evidence tags, checked by a tool; the Founder approves each from a short request (Q9 B).','bca587f7, c2465cc5'],
  ['o12','o','2026-11-29','D','Hand a workline over with a prompt','Rule: work that moves between a cloud session and the H: desktop ends with a copy-paste-ready prompt.','7d03b510'],

  // ---------------------------------------------------------------- planner core (cont.)
  ['p23','p','2026-11-06','B','Finom alaprajz + Varler Papír','A classical-plan round (CE-1, CE-5, CE-7) and a paper document style.','ff881ccc'],
  ['p24','p','2026-11-17','B','Rajztár','Electrical document data store + Stúdió: package wizard, sheet editor, symbol editor.','2c448374'],
  ['p25','p','2026-11-30','B','Night fixes in the Planner','The first night review: esc() covers attributes, readers refuse unknown model versions, tests build dist first.','77e29d69, 41a73abe, 994ef585'],
  ['p26','p','2026-12-09','D','Planner 2.0 program','Examine the Planner part by part (census, review, red team, god\'s view), then rebuild the core by strangling 1.x.','c23071b2, 56d460d4'],
  ['p27','p','2026-12-10','D','Planner 2.0 night','Seven reviews with red teams (171 findings, 45 live defects), the god\'s view, the P4 core draft, 58 decisions.','4c487d3b, 3b375a0d, 43d3f730, 0d08de07, 7198df77'],
  ['pq2','p','2026-12-11','Q','When does wave 1 start?','The wave-1 build pack is ready (12-10) and merged (12-11); the record shows no start date or devline for it.','ask'],

  // ---------------------------------------------------------------- wiring (cont.)
  ['w11','w','2026-12-10','D','Wave 1: dual-source wiring editor','The first Planner 2.0 build wave: a wiring editor that keeps two sources of truth in step.','8e461552'],

  // ---------------------------------------------------------------- materials (cont.)
  ['s8','s','2026-12-16','B','daniella-mcp','Wholesaler stock and price through a local MCP server and index; whole material lists checked at once.','0f9f2dee, f9bc66ad, 7f89413a'],
  ['s9','s','2026-12-16','B','Inventory: industrial board entries','13 catalogue entries from an industrial distribution-board material list (no stock).','e2ec8e42, 799f18fd'],

  // ---------------------------------------------------------------- money (cont.)
  ['m9','m','2026-12-15','D','Legal data-use pack','EU/HU vs US frame, a fine-print toolkit, a Hungarian terms-of-use draft that needs a lawyer\'s review.','5f1d9bfa, 68885e98, 783faf5e'],

  // ---------------------------------------------------------------- client look (cont.)
  ['c6','c','2026-11-02','B','Varler logo + divergence ring','The animated mark and the ring as a notification board; the power ON / OFF studio logo on 12-06.','5b25d4a9, 07a2e4bf, d6f21e3e'],
  ['c8','c','2026-11-17','D','Feature Dioramas','Every VRG feature as an isometric diorama in the Kapu emblem\'s language; later an iso-kit plugin.','cb2a431f, data-vault-lf 1796872'],
  ['c7','c','2026-12-17','D','Visualisation lessons review','Lessons from a client visualisation job, anonymised: skill drafts, a tool plan, a drawing-engine sketch with 11 tests.','622d3431, c70eefa5, 614dbf60'],

  // ---------------------------------------------------------------- hardware (cont.)
  ['h10','h','2026-12-09','D','OpenWrt P1 plan','A flashing plan for a second router: pinned images with sha256, an intermediate path, TFTP rollback.','01814019'],
  ['h11','h','2026-12-14','D','Kapocs','Phone ↔ desktop connector: a PC program, a phone app and own ESP32-S3 dongles, Level 1 (USB HID) to Level 4.','802f8428, 26a96081'],

  // ---------------------------------------------------------------- infrastructure (cont.)
  ['i11','i','2026-11-28','B','Containment','A disposable, isolated VM on demand: Windows Sandbox or a portable QEMU on a stick.','b8b0a9f3, b286ea9a'],
  ['i12','i','2026-12-01','B','BACKUP 6: off-site copy','After the H: SSD dropped off the bus: git bundles and work-folder zips in OneDrive.','eaafadf6, mem:h-drive-failing-rescue'],
  ['i13','i','2026-12-07','B','GO REMOTE + Útravaló','Three days on a laptop; a one-file startup kit downloads, checks and installs the toolchain.','bca6bdae, de3911ce, 0efe2c78'],
  ['i17','i','2026-12-09','B','Repo MCP servers','.mcp.json registers vrg-stack and kodvaros for every session, on one shared stdio core.','670e0520'],
  ['i14','i','2026-12-10','B','START2','The START menu with two-letter codes next to the one-key START; every code pinned.','445e40d4, 61f549cd'],
  ['i15','i','2026-12-11','B','GO HOME + anonymise','The trip merged back into main; client codes swapped for neutral ones.','0b794366, 74229ac1'],
  ['i18','i','2026-12-16','D','vrg-share protocol','Sealed file sharing over a relay worker: contract, CLI, page, known-answer vectors.','vrg-share 5c30227, 68344e8, 4e6bc72'],
  ['i16','i','2026-12-19','B','Containment: VM lessons','What a run does not prove written down; run footprint and reports, settings read back, the forgotten-machine sweep.','c5dbbd9f, fdf547db, 51099100, ed9a5762'],

  // ---------------------------------------------------------------- Kódváros (cont.)
  ['k10','k','2026-11-06','B','Kódváros on the phone','Each branch\'s city from GitHub on the phone (M5), with a phone layout on 11-19.','39f02985, 9e5b9b91'],

  // ---------------------------------------------------------------- knowledge (cont.)
  ['r9','r','2026-11-02','B','MindMap Board view','The Varler SUI Story Board inside the MindMap.','2766cfa0'],
  ['r10','r','2026-11-07','B','VRG Stack','Every map of the work as one layered graph: Holo shell, neuron codes, Rétegverem, the exploded layer stack.','47aa8f1d, 0e46f7ae'],
  ['r11','r','2026-11-09','B','Stack layer pages','Ötletfolyam (ideas as a lineage river), Vonaltérkép, Döntésnapló, Commit-pixel, Vezérlőterem, Futásnapló.','deff5764, 3c39f6de, 6ec32394, e2b31486, f01b219e'],
  ['r21','r','2026-11-11','D','VRG Jegyzetek study','Market analysis, modular feature list and a Simple mode for a notes app (EN + HU).','bc5d4952, 29441610'],
  ['r12','r','2026-11-20','B','Érintésnyom','The Stack\'s layers lit by the work that touches them; what a prompt will touch, before it runs.','fb1ecd75, 6a04ea58'],
  ['r13','r','2026-11-21','B','VRG Kisokos','Electrical handbook: lamp types, Előírások cards, Tankönyv level 2, protection values checked against public sources.','d62dd6b9, 7793435a, 5406a2f6, aec457f9'],
  ['r14','r','2026-11-25','B','Stack S1–S19','Strings, live build, write gateway, page contract; the last layers (asks, signals, devices, people).','0f7eab8e, 1f18a331, d0982857, 1aad1d75, ef11f111'],
  ['r15','r','2026-11-26','D','Bicameral Examination rulings','The Planner\'s suite count, and one { format, version } envelope for every new file format.','a4b4381c'],
  ['r16','r','2026-12-14','D','Link review','The Founder\'s links and phone screenshots reviewed for work value; INDEX.json + find.js.','72144f7a, 1382a839, 88a732fb'],
  ['r17','r','2026-12-15','D','Powerwords research','What one-word command terms are called; set A from the web, set B counted from our own requests.','3976ea91, d52b475d, 2af7cd3d'],
  ['r20','r','2026-12-19','D','Ötlettér prototype','A one-page nebula space: an idea gets a body from its text, threads, fusion, seeds, a capsule; saved as legacy.','f5fa75fc, Otletter/legacy/otletter.html'],
  ['r18','r','2026-12-19','D','Ötlettér plan','Merge the MindMap idea log and the Ötlettér: one store (Ötlettár), several views; decisions OT-1 … OT-5.','f5fa75fc, docs/otlettar/PLAN.md'],
  ['r19','r','2026-12-19','B','Ötlettár store + timeline to today','This timeline brought to 12-19, and the vrg-otlettar v1 store with importers, exporters and private ideas.','devline Dune (dn/dune), 2d8cd3f7'],

  // ---------------------------------------------------------------- field: VRG Mobile + Sketcher
  ['f1','f','2026-11-06','B','Mobile BETA wave','Kódváros online, Képernyő, Átadás, Indítópult, Értesítések, the UI Kit look: the phone as the PC\'s remote and inbox.','e3443c61, 770d70f9, 25497ac7, e8a933fe, 253a4bc2'],
  ['f2','f','2026-11-12','B','Mobile M21–M23','The Desktop\'s apps, the PC\'s Claude sessions and its work folders on the phone, over the relay.','f7f78274, 6c9cc560, 0a77261b'],
  ['f14','f','2026-11-16','B','VRG Térkép job layer','Job pins by status with a precision ring, guest and embed guards, an offline geocoder, kill switch and access log.','e461b658, 96837e65, 3374d7a2'],
  ['fq1','f','~2026-11-16','I','Need: survey the site on the phone','A quote starts on site: rooms, photos and wants are best captured where the job is, then sent to the Planner.','inferred'],
  ['f3','f','2026-11-17','B','Vázlat + Fotópont','Field sketch screen (M24) and photo points (M25); the Planner imports the sketch package and marks inferred sizes ≈.','db27a647, a7238e8b, 64576383'],
  ['f4','f','2026-11-18','B','VRG Sketcher','Field kit catalog, shadow engines in Kotlin and JS kept equal by one fixture, survey model v2, variants (GO VARIANT).','22f18dc4, e6572650, e73308b7'],
  ['f5','f','2026-11-18','B','Eszközök: phones approved by QR','The owner\'s phone approves another by QR, the Proton Vault way; the iPhone web app the same way.','b22b4373, d47f73db'],
  ['f6','f','2026-11-21','B','Sketcher forks F1–F10','Ten parallel forks: site placement, takeoff engine, Kamera 2, room wants, survey report, e2e scenarios.','ed576eda, f29ebd28, 38dbe472, d2fc7925, 15974558','All ten merged 11-21; their rule D-90 (modular, switchable, integrated) became general'],
  ['fq2','f','2026-11-22','Q','Does the takeoff feed Planner 2.0?','The Sketcher\'s takeoff engine and the Planner 2.0 dual model both exist; the record does not say whether one feeds the other.','ask'],
  ['f15','f','2026-11-21','B','Térkép feed, guidance, relief','The nearest useful places, turn-by-turn guidance, measured building heights; the Kocka map cube on 11-25.','f2acf89f, 471747ab, f987a461, cc425494'],
  ['f7','f','2026-11-22','B','skcam K1–K6: measuring from photos','Szobadoboz, Síkmérés on a plane, Körkép 360°, Ház 3D point cloud, ARCore behind one switch.','34d40669, e025c3c5, 711b9e3e, 87a55842, 3b4f74a6'],
  ['f8','f','2026-11-23','B','Radar','One radar for everything around, a plugin per program; its snapshot feeds the Data Vault\'s Radarom.','81e925fc, 5633e064'],
  ['f9','f','2026-11-23','B','Mobile UI audit','Every long-press action also visible, 48 dp targets, faint text at 4.5:1 in every palette.','0bbd282b, 327468d6, 58398603'],
  ['f10','f','2026-12-10','B','Kézjel: hand gestures','Camera hand gestures as a controller source (M76); a tester with vocabulary, attention gate and a Minority Report tab.','7abd4a32, bbc18462, e61f1961'],
  ['f16','f','2026-12-10','X','Képernyő 2: phone as a monitor','Hardware video and a USB link make the phone a second monitor (M77, planned; D-202 … D-205 open).','7e076261, c7a324e5','Rechecked against spacedesk 12-14; the connector idea went on in Kapocs'],
  ['f11','f','2026-12-15','B','Tükör','Mirror and inspection camera (M78): torch, turn and flip, freeze, touch lock.','3ca0cd7e, 48bd4d08, 60e8f07a'],
  ['f12','f','2026-12-17','B','VRG Kamera teszter','A kamera/ hub: 65 feature cards out of 114 inventoried camera ideas, offline, touch-to-scan.','f62c2a4c, 647a7dcd, 46b3c9e6'],
  ['f13','f','2026-12-17','D','D-198: Légegér is the controller','The AirDeck itself becomes the unified controller; the Kézjel camera source goes into it.','36842507, d590a961'],

  // ---------------------------------------------------------------- VRG Asztal + control
  ['aq1','a','~2026-11-03','I','Need: one desk over every tool','START lists dozens of pages; one shell should show finished things to the user and the rest to dev.','inferred'],
  ['a0','a','2026-11-04','B','VRG UI Kit','One component kit: gallery, time views, density, themes; family 11 Jelölések in v1.1.','bd243116, cbe64470, d59f7566'],
  ['a1','a','2026-11-04','B','Dashboard WP-01 … 25','D0–D4 into the repo: viewer, open-with, a terminal pane, the Founder\'s answers DESK-Q40 … Q66.','97e05de1, f6ae1d55, e7ffacdf, 43bf8ac4'],
  ['a2','a','2026-11-10','B','VRG Asztal U0–U9','Inventory of 526 rows, a 91-item catalog with User / Dev / All levels, in-shell apps, VRG Desktop.exe.','825d4397, 956feeba, 616ac0d1, 5765a956, 9cc0a804'],
  ['a3','a','2026-11-11','B','Lapok + Archive in the Asztal','Sheets on a 4×4 grid; the Artifact Archive on the Desktop and on the phone.','be81a686, 2f1b3f6c'],
  ['a17','a','2026-11-23','B','VRG Böngésző','A standalone browser app: one links format, work context, datasheets, watching the web, sharing; vrg-open on 12-13.','8588a6c8, 51ddfd18, 2371939a, 58585590'],
  ['a4','a','2026-11-24','B','Munkamenetek, Vezérlő, Előszűrő','Claude Code sessions as a window, a controller and a prompt pre-filter (WP-50 … 53).','11250b03, 092d2e07, 295471e3'],
  ['a5','a','2026-11-25','B','Voice line WP-54 … 59','Offline dictation, a voice command overlay, a screen reader, spoken answers, hand and speaker check.','3a100b67, d8308891, a1d57854, 08b80265, 87dda23a'],
  ['a6','a','2026-11-25','B','Fényjel + Grafit','Pixel icons and tokens for the shells (Fényjel); a graphite dot-matrix dark theme (Grafit).','a0c7e281, 0dc7722d, 461ba81c'],
  ['a7','a','2026-11-28','B','Kokpit + Munkamenet-figyelő','A prompt-dressing board (WP-64), running sessions as cards (WP-63), the hooks\' Path view (WP-68).','c247de9b, 66aebea3, 31ea01e9'],
  ['a8','a','2026-12-02','B','FUI design system','shared/fui: a control-room UI kit with mono / mixed / sans type modes.','6a687563, f647aeb3'],
  ['a9','a','2026-12-03','B','Vezérlőmező P1 … P11','One control field for AI sessions: launch tickets, work lanes, measured packs, night economy, fences, the phone.','fd17c9ae, 41d01a23, e8f19232, 0ca6e83f, e7b36be2'],
  ['a10','a','2026-12-03','B','ModKit: vrg-guard + vrg-band','Two Claude Code mods: a guard on tool calls and a status band.','866e8b13'],
  ['a11','a','2026-12-05','B','Terminals + VRG Létesítmény','Seven typed terminals (only Master elevated); every catalog unit as a room on six isometric floors.','fb4e449f, 4f6f278a'],
  ['a12','a','2026-12-06','B','Tablet (TT)','The Desktop\'s other side: a 3D power-plant campus as the menu.','a3e444dd, 3de80ac1'],
  ['a13','a','2026-12-15','D','Asztal 2.0 architecture','Three faces, one tile engine (Lapok 2), the vrg-tile v1 catalogue, one session model; a night pack.','85c5b8ea, 0042a050, 9a8c6054'],
  ['a14','a','2026-12-15','B','Asztal 2.0 night','Lapok 2, the tile catalogue, the session model and the Napló logger built by four devlines, reviewed by a fifth.','b008b56f, 00ac5368, 2638ab3e, 5c79bc34, a9b018d0'],
  ['a15','a','2026-12-16','B','Powerwords + Kedvencek','A Rövidkódok box of command words; a favourites store (vrg-favorites v1) and its door.','6097d20c, e4d78f35, a1763ed8'],
  ['a16','a','2026-12-19','B','Szótár','The Kokpit\'s dictionary of prompt words beside it; then a one-file standalone build.','fbd54537, 196b44b3, 27fb5f93'],

  // ---------------------------------------------------------------- night runs + Dev Night
  ['nq1','n','~2026-11-29','I','Need: work while asleep','The usage window resets overnight; unattended runs turn idle hours into reviewed work.','mem:night-review-runs'],
  ['n1','n','2026-11-30','B','Night review driver','tools/night: overnight quality + observer review behind a write fence; the first night stopped on the usage limit.','518ca228, aa980eec, mem:night-review-runs'],
  ['n2','n','2026-11-30','B','vrg-driver spec','A generic driver format (vrg-driver v1) any night run can be written in; the Kokpit exports a driver task.','2e01ab93, c2b8a493'],
  ['n3','n','2026-12-05','D','Delos staff lineup','The Council retired; heads, workers, a board and guests as personas.','mem:delos-staff-lineup'],
  ['n4','n','2026-12-09','B','Night runs on the road','Remote-night and the Planner 2.0 night as driver specs; a network outage waits for the uplink.','d3cd5f71, 6938a8db, 4db4172b'],
  ['n5','n','2026-12-12','B','Dev Night: Tower + devlines','A central window plans, opens one worktree and dn/ branch per devline, and alone merges; Amber, Birch, Cedar, Delta.','state/2026-12-12/devlines.json, 283cbfc7, 27957784'],
  ['nq2','n','2026-12-12','Q','What ended the Council?','The Council (10-31) and Delos (12-05) are on record, then Tower + devlines (12-12); no ruling says why building left the seats.','ask'],
  ['n6','n','2026-12-15','D','Tower snapshot + GO TOWER','Tower writes its own handover; the rules learnt (DECIDED / BLOCKED / FAILED, no heredocs) go into the brief.','8013bb9e, docs/tower/TOWER-SNAPSHOT-2026-12-15.md'],
  ['n7','n','2026-12-16','B','Torony 2.0','The second orchestrator: config detector, guard v2 with a permission relay, brief v2; built on an analysis of 734 asks.','torony 1637659, 3d78a77, 85938f4, 4b06262'],
  ['n8','n','2026-12-16','B','The merge morning','Eleven devlines landed through Tower in one morning (Fjord … Lumen), each reviewed first.','6262b6f5, 23b132dd, 5e94d3f2, 629727ff'],

  // ---------------------------------------------------------------- Data Vault
  ['v1','v','2026-11-14','B','Proton Vault v1','A library app: notes, sensor lab, board, crash reports, Android shell; Átjáró LAN sharing.','data-vault-lf e3a9ec6, 64d60af'],
  ['v2','v','2026-11-14','B','A kapszula útja','The ferrocella capsule decoded step by step in 3D from its own characters (base64url, traced DEFLATE).','data-vault-lf 4f36758, 4deb5f0'],
  ['vq1','v','2026-11-20','Q','Why did Proton Vault become cells?','Proton Vault v1 (11-14) was archived a week later and its content harvested as cells; the reason is not written down.','ask'],
  ['v3','v','2026-11-21','B','Data Vault: 500 cells','Proton Vault archived; 500 cells harvested from our own work; Vault Futures as seed cells.','data-vault-lf 0be5950, d697715'],
  ['v4','v','2026-11-22','B','Vault shell, MCP, request loop','Reads the Stack\'s pillars; one host with editions as recipes; a read-only MCP server; ask in the shell, answer with a screen.','data-vault-lf 6bd1591, 7799074, 5dbba42, 974635f'],
  ['v5','v','2026-12-14','B','Link review into the Vault','The reviewed links and their sources put into the vault by its protocol (Garnet).','88a732fb, data-vault-lf 337b0a8'],
  ['v6','v','2026-12-18','B','Cells from devlines','A devline\'s proposed cells land in the vault; an offline Vega-Lite animation kit on 12-19.','data-vault-lf 3f6cde8, fa8e864'],

  // ---------------------------------------------------------------- Living line
  ['l0','l','2026-11-20','B','VRG Munkavászon','A Claude Code session drawn live: commands, embedded images, parallel workflow lanes.','e05a097a, 537c3a46'],
  ['lq1','l','~2026-12-09','I','Need: see the work alive','Sessions, commits and night parts are invisible while they run; show them as something that lives.','inferred'],
  ['l1','l','2026-12-10','B','Living console','Every Claude session, commit and night part as a cellular automaton: a map, trails, import links as channels; on the phone.','d311f94b, 0e7c59ec, 1c77418e, c42b3078'],
  ['l2','l','2026-12-11','B','Living console + prompt','Inverse effects, ripples, record and replay.','01317571, d9c53678'],
  ['l3','l','2026-12-13','B','LIVING-CODE devlines','Code as the seed, an effect pass, combos and chains, the devline chronicle.','279d6c6b, 0fced0b5, 63a7a290, 73e2817d'],
  ['l4','l','2026-12-15','D','LIVING-CODE guidelines','The Founder\'s guidelines G1–G10 and draft phase L3 (typography on Claude Code windows).','178077e8, 8c449b97, 9b25bf63'],
  ['l5','l','2026-12-15','D','Living side window','A window beside a modded terminal; it grew into the Control canvas and then Asztal 2.0.','c3a67c2e, 5f51fc51, e74429c7'],
  ['l6','l','2026-12-19','B','Living Space 3D','The Living Console\'s types as a 3D sandbox: creature designer, ferrocell view modes, the world as a checksummed capsule link.','living-space3d 09c74dc, bc88ffe, aa1d07d'],
  ['l7','l','2026-12-19','D','Living Space idea box','Ranked continuations, and an idea box that commits each idea.','living-space3d 1f7af6e, ffcffc3'],
  ['lq2','l','2026-12-19','Q','What work does Living Space 3D serve?','It ports the Living Console into 3D with creature and ferrocell modes; no line says which work need it answers.','ask'],
];

const LINKS = [
  // origins
  ['o1','pi','trig'], ['o1','m1','trig',1], ['o1','b0','trig',1],
  ['o2','o3','meth'], ['o3','o4','dev'], ['o3','o5','meth'], ['o5','o6','meth'], ['o5','o7','dev'], ['o7','o8','dev'],
  ['o9','o10','trig',1], ['o3','o10','meth'], ['o6','o10','meth'], ['o3','oq1','meth'], ['oq1','o10','trig'], ['o10','r7','feed'],
  ['o3','p7','meth'], ['o4','p7','dev'], ['o3','p8','meth'], ['o3','p11','meth'], ['o3','p13','meth'],
  ['o3','p16','meth'], ['o3','i3','meth'], ['o3','k3','meth'], ['o6','p15','meth'], ['p12','o6','fork'],
  ['p10','o7','merge'], ['p15','o8','merge'],
  // planner trunk
  ['pi','p0','dev'], ['pq1','p0','trig'], ['p0','p1','dev'], ['p1','p2','fork'], ['p0','p3','dev'],
  ['p3','w1','dev'], ['i1','p4','feed'], ['m2','p5','trig'], ['p6','p7','dev'], ['p7','p8','dev'],
  ['p4','p10','merge'], ['p7','p10','merge'], ['p8','p10','merge'], ['p9','p10','merge'],
  ['p10','p11','dev'], ['p11','p12','dev'], ['p4','p13','feed'], ['p9','p13','feed'], ['p13','p14','trig'],
  ['p14','p15','fork'], ['p13','p16','dev'], ['p2','p17','feed'], ['p17','h6','feed'],
  ['p18','w10','merge'], ['r3','p19','feed'], ['r4','p19','feed'], ['p19','k2','feed',1],
  ['r6','p20','dev'], ['p7','p21','dev',1], ['w8','p21','feed'], ['k7','p22','look'],
  ['p0','s2','trig'], ['p0','r1','feed'],
  // wiring
  ['w1','w2','dev'], ['m1','w2','trig'], ['b3','w3','trig'], ['w3','w4','dev'], ['w4','w5','dev'], ['b3','w5','trig'],
  ['w4','p13','trig'], ['w3','b5','feed'], ['w1','w7','dev',1], ['w6','w7','dev'], ['w7','w8','dev'],
  ['w7','w9','feed'], ['p20','w9','feed'], ['m4','w9','feed'], ['w9','w10','trig',1], ['wq1','w10','trig'],
  ['w2','s4','feed'],
  // money
  ['m1','m2','dev'], ['m2','m3','dev'], ['m3','m4','dev'], ['w4','m4','feed'], ['w5','m5','feed'], ['m4','m5','dev'],
  ['m4','m6','trig'], ['m3','m6','dev'], ['m6','m8','dev'], ['m0','m7','dev'], ['mq1','m7','trig'], ['m2','mq1','feed'], ['m4','mq1','feed'],
  ['pq1','m8','trig'], ['c1','m3','look',1],
  // materials
  ['s1','s2','dev'], ['s2','s4','feed'], ['s0','s5','dev'], ['s2','s5','fork'], ['s5','s6','dev'], ['s3','s7','dev'],
  ['s3','r2','feed'], ['s5','h5','feed'], ['s6','h7','feed'], ['s7','r3','feed'], ['s7','b11','feed'],
  // BRIDGE
  ['bq1','b0','trig'], ['b0','b1','dev'], ['b1','b2','dev'], ['b2','b3','dev'], ['b3','b4','fork'],
  ['b2','p7','trig'], ['b5','p9','dev'], ['b3','b6','trig'], ['b6','b9','dev'], ['b2','b8','trig'],
  ['b8','b7','feed'], ['b3','b7','trig'], ['b3','b10','trig'], ['b10','b12','dev'], ['b10','p16','trig',1],
  ['b9','b11','feed'], ['h7','b11','feed'], ['b11','i3','feed'], ['b6','b13','dev',1], ['b0','h1','fork'],
  // hardware
  ['h1','h3','trig'], ['h2','h6','feed'], ['hq1','h4','trig'], ['h5','h7','dev'], ['h6','h9','feed'],
  ['h2','h3','meth'], ['h4','h6','merge',1], ['k3','h8','trig',1],
  // client look
  ['c1','c2','look'], ['c1','c3','look'], ['c4','c3','meth'], ['p7','c2','feed'], ['c1','p11','look'],
  ['m3','c5','dev'],
  // infrastructure
  ['i1','i2','dev'], ['iq1','i3','dev'], ['i1','i3','dev'], ['i3','i4','fork'], ['i3','i5','dev'],
  ['iq2','i5','trig'], ['k3','i5','merge'], ['i2','i6','dev'], ['i2','i5','merge',1], ['i6','i7','dev'],
  ['iq3','i8','trig'], ['i8','i9','dev'], ['h9','i9','feed',1], ['i9','i9b','dev'], ['r7','i9b','feed'],
  ['iq4','i10','trig'], ['p15','i10','feed'], ['k7','i6','look'],
  // Kódváros
  ['kq1','k1','trig'], ['k1','k2','dev'], ['k2','k3','dev'],
  ['k3','k4','dev'], ['k4','k5','dev'], ['k5','k6','dev'], ['k3','k7','dev'], ['k5','k8','dev'],
  ['i10','k9','feed'], ['k8','k9','dev',1],
  // knowledge + style
  ['r0','r1','merge'], ['r1','r2','dev'], ['r1','r8','dev'], ['s6','r8','dev'], ['k7','r8','look'],
  ['r4','r5','meth'], ['r5','r6','meth'],

  // ================================================================ 2026-11-01 → 2026-12-19 (devline Dune)
  // origins
  ['o10','o11','dev'], ['o5','o12','meth'], ['o12','i13','meth'],
  // planner + wiring
  ['p22','p23','look'], ['p23','p24','dev',1], ['n1','p25','trig'], ['p25','p26','trig',1], ['p26','p27','dev'],
  ['p19','p26','feed'], ['p27','w11','dev'], ['w10','w11','merge',1], ['p27','pq2','trig'],
  // materials, money, client look, hardware
  ['s2','s8','feed'], ['i17','s8','meth'], ['s2','s9','dev'],
  ['m9','i18','feed',1], ['i4','m9','meth',1],
  ['c1','c6','look'], ['c6','a6','look',1], ['i3','c8','look'], ['c4','c7','meth'], ['c7','v6','feed'],
  ['h8','h10','dev'], ['i8','h11','feed',1], ['f16','h11','merge',1],
  // infrastructure
  ['i11','i16','dev'], ['i7','i12','dev'], ['i12','i13','trig',1], ['i13','i15','dev'], ['i6','i14','dev'], ['k2','i17','dev'],
  // Kódváros
  ['k1','k10','dev'], ['k10','f1','merge'],
  // knowledge
  ['r1','r9','dev'], ['r10','r11','dev'], ['r11','r12','dev'], ['r10','r14','dev'], ['r12','r14','dev'], ['r13','r14','feed'],
  ['r7','r10','feed',1], ['r0','r21','meth',1], ['o10','r15','meth'], ['r15','r19','meth'],
  ['r9','r18','feed'], ['r11','r18','feed'], ['r1','r18','merge'], ['r20','r18','merge'], ['r18','r19','dev'], ['n7','r19','meth'],
  ['r16','v5','feed'], ['r17','a15','dev'], ['r10','v4','feed'],
  // field
  ['i9','f1','dev'], ['f1','f2','dev'], ['f2','f3','dev'], ['fq1','f3','trig'], ['p0','f3','feed'], ['f3','f4','dev'],
  ['f4','f6','dev'], ['f6','f7','dev'], ['v1','f5','meth'], ['f1','f8','dev',1], ['f8','v6','feed',1], ['f1','f9','dev'],
  ['a0','f9','look'], ['f10','f13','merge'], ['i8','f13','dev'], ['f10','f12','feed'], ['f11','f12','feed'], ['f7','f12','feed'],
  ['m3','f14','feed'], ['f14','f15','dev'], ['f4','f15','feed'], ['f1','f16','dev'], ['f6','fq2','trig'], ['fq2','p27','feed',1],
  // Asztal + control
  ['aq1','a1','trig'], ['a0','a1','look'], ['a1','a2','dev'], ['i6','a2','feed'], ['a2','a3','dev'], ['a3','a4','dev'],
  ['a4','a5','dev'], ['a0','a6','dev'], ['a4','a7','dev'], ['a6','a8','dev'], ['a7','a9','dev'], ['a8','a9','look'],
  ['a9','a10','fork'], ['a2','a11','dev'], ['a11','a12','dev'], ['l5','a13','dev'], ['a12','a13','merge'], ['a13','a14','dev'],
  ['a14','a15','feed'], ['a15','a16','dev'], ['a7','a16','feed'], ['a2','a17','dev'], ['a17','n5','feed'], ['l0','a4','feed',1],
  // night runs + Dev Night
  ['o9','nq1','trig',1], ['nq1','n1','trig'], ['n1','n2','dev'], ['a7','n2','feed'], ['n2','n4','dev'], ['o10','n3','dev'],
  ['n3','n5','dev',1], ['n4','n5','dev'], ['n5','n6','dev'], ['n6','n7','trig'], ['n5','n8','dev'], ['a14','n8','merge'],
  ['a10','n7','feed'], ['n3','nq2','trig'], ['nq2','n5','trig',1], ['i11','n7','meth',1],
  // Data Vault
  ['v1','v2','dev'], ['v1','vq1','trig'], ['vq1','v3','trig',1], ['v1','v3','dev'], ['v3','v4','dev'], ['v4','v5','dev'], ['v5','v6','dev'],
  ['v2','l6','meth',1],
  // Living line
  ['lq1','l1','trig'], ['k3','l1','meth',1], ['l0','l1','feed',1], ['l1','l2','dev'], ['l2','l3','dev'], ['n5','l3','meth'],
  ['l3','l4','dev'], ['l4','l5','dev'], ['l1','l6','dev'], ['l6','l7','dev'], ['l6','lq2','trig'], ['l7','r18','feed',1],
];

module.exports = { LANES, NODES, LINKS };
