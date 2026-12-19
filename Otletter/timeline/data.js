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
  ['o10','o','2026-10-31','B','VRG Council','Founder + Bernard the Hand + persona seats, strong models plan, cheap ones construct; briefs + gate.','3db81b0'],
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
  ['p19','p','2026-10-22','D','Planner MCP pack','The ACTIONS registry as an MCP command surface; analysis only.','75ebcc8','Dormant'],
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
  ['i8','i','2026-10-27','B','Légegér (AirDeck)','The phone as a gyro air mouse and app controller.','5366ba3, 7222dc8','Became the first feature of VRG Mobile'],
  ['i9','i','2026-10-29','B','VRG Mobile','Companion app shell: pairing, GitHub sign-in, notes, file board, Gömb.','a898e89 … 5bfa6c0'],
  ['i9b','i','2026-11-01','B','Mobile M14: Gömb','The Solomon sphere, one swipe right of the phone home screen.','5bfa6c0'],
  ['iq4','i','~2026-10-31','I','Need: on site + dev on the go','Your answer (Q8 A): a console for real jobs on site, plus dev work on the go.','inferred'],
  ['i10','i','2026-11-01','B','Varler Console','Electrician\'s field console PWA + pocket dashboard + live agent trace.','95c3e5d, 3b257be, 4567276'],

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
  ['r1','r','2026-09-16','B','VRG MindMap A–E','Themes, action registry, coloured layers, layer-bound items, the RNA helix model.','mem:project-vrg-mindmap'],
  ['r2','r','2026-09-21','B','Borrowed from jsMind + mind-elixir','Indexed lookups, bendable connections, edge styles.','10a57b6, 3c67af2, aa35f7e'],
  ['r3','r','2026-10-19','D','CAD sources study','CADCraft / SolidCraft / USD BRep: DXF, rooms from walls, snap; the Planner has no MCP.','mem:project-cad-sources-planner-mcp'],
  ['r4','r','2026-10-20','D','REA study','Reverse Engineer Anything: no Xtensa support; its MCP contract is worth borrowing.','mem:project-rea-research'],
  ['r5','r','2026-10-23','D','FLIP fluid spike','A clean-room fluid sim; best idea for us is spatial-hash label de-collision.','mem:project-flip-fluid-research','Dormant'],
  ['r6','r','2026-10-23','D','Sweep-cut chase note','A Fusion sweep → cut frame read as a wall chase + box pocket.','mem:project-chase-sweep-cut'],
  ['r8','r','2026-10-27','B','Mélyvíz in MindMap + BuildTree','The new style becomes the default theme of both apps; colour stays owned by the shared palette.','250b235, f058e6f'],
  ['r7','r','2026-11-01','B','Solomon','Three-signal check over the knowledge base, shown as the Gömb on the phone.','977c8f0'],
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
];

module.exports = { LANES, NODES, LINKS };
