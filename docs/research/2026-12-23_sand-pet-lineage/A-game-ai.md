# Lineage of game AI, pathfinding and group movement (to 2026)

All web sources read 2026-12-23.

## How to read this

**What "read" means here.** Direct page fetches were blocked (network allow-list), so every "read" source was seen only as a
**web-search excerpt or summary**, not the full page, paper or LICENSE file. Re-open a source before quoting it.

| Mark | Meaning |
|---|---|
| **P** | Date/attribution seen in an excerpt tied to the paper, publisher, author, official project page or repo |
| **S** | Seen only in secondary material (wiki, press, slides, blog) |
| **U** | **Unverified**: from model memory; any URL beside it was not read, or did not support the claim |

The mark covers date and attribution. **The "technique" column is my own re-implementable condensation** (mostly background
knowledge), not a quotation of the source, unless the text says the source says it. Licence "not checked" means no licence was
seen. No repo was opened, so **no licence was read from a repo file** and no tags or commit dates were pinned (one exception
noted: Yuka's last push).

## 0. Before and beside games: creatures and early machine play

| Year | Milestone | Technique (small version) | Source | Mark | Code, licence |
|---|---|---|---|---|---|
| 1948-50 | W. Grey Walter's tortoises Elmer and Elsie | Light and touch sensor wired to two motors: seek light, back off on bump, wander when nothing is sensed. | [IEEE Spectrum](https://spectrum.ieee.org/meet-roombas-ancestor-cybernetic-tortoise) | S | none searched |
| 1950 | Shannon, chess programming paper (Phil. Mag.) | Minimax over a game tree with a scoring function at the cut-off depth. | [Fermat's Library](https://fermatslibrary.com/s/programming-a-computer-for-playing-chess) | S | none searched |
| 1959 | Samuel, checkers learner (IBM Journal 3(3)) | Remember positions with their values (rote); tune evaluation weights from play. | [paper copy](https://www.cs.virginia.edu/evans/greatworks/samuel.pdf) | P | none searched |
| 1961 | Michie, MENACE (304 matchboxes) | One box of beads per board state; draw a bead to move; add beads after a win, remove after a loss. | [Wikipedia](https://en.wikipedia.org/wiki/Matchbox_Educable_Noughts_and_Crosses_Engine) | S | none searched |
| 1966 | Weizenbaum, ELIZA (CACM) | Keyword patterns with reassembly templates; no understanding. | [arXiv 2406.17650](https://arxiv.org/html/2406.17650v1) | S | none searched |
| 1984 | Braitenberg, *Vehicles* (MIT Press) | Sensors cross- or straight-wired to motors give "fear", "aggression", "love". | [Nature review](https://www.nature.com/articles/312573a0.pdf) | S | none searched |

## 1. Scripted patterns and rule tables

| Year | Milestone | Technique (small version) | Source | Mark | Code, licence |
|---|---|---|---|---|---|
| 1962 | Spacewar! (Russell and others, PDP-1) | No AI opponent: two human ships. Physics only (thrust, inertia; central-star gravity is U). | [Computer History Museum](https://www.computerhistory.org/pdp-1/spacewar/) | S | not checked |
| 1971 | Computer Space (Bushnell, Dabney) | Single player against machine-steered saucers. Saucer behaviour is U. | [Wikipedia](https://Www.Wikipedia.org/wiki/Computer_Space) | U (saucers) | none searched |
| 1978 | Space Invaders (Nishikado, Taito) | Rigid formation: step sideways, at the edge drop and reverse. One invader is redrawn per frame, so fewer invaders march faster. | [Computer Archeology](https://computerarcheology.com/Arcade/SpaceInvaders/Code.html) | S | disassembly, not checked |
| 1979 | Galaxian (Namco; Sawano; released 15 Sep in Japan) | Formation plus individual aliens peeling off on curved dives aimed near the player. | [Wikipedia](https://en.wikipedia.org/wiki/Galaxian) | S | none searched |
| 1980 | Pac-Man: mode clock | Global timer alternates scatter (each ghost to its own corner) and chase; scatter happens four times per level, then chase for good. Level-1 7/20/7/20/5/20/5 s is U. | [Pac-Man Dossier](https://www.gamedeveloper.com/design/the-pac-man-dossier) | P (modes), U (seconds, release month) | not checked |
| 1980 | Pac-Man: Blinky | Chase target = player's tile. Late in a level ("Cruise Elroy") keeps targeting the player during scatter. | same | P | |
| 1980 | Pac-Man: Pinky | Target = 4 tiles ahead of the player. (The up-direction offset bug is U.) | same | P | |
| 1980 | Pac-Man: Inky | Take the point 2 tiles ahead of the player; double the vector from Blinky to it. | same | P | |
| 1980 | Pac-Man: Clyde | Farther than 8 tiles: chase the player; nearer: go to his corner. | same | P | |
| 1980 | Pac-Man: frightened | On energizer: flee by random turns, scatter/chase clock paused; duration shrinks by level. | same | P | |
| 1980 | Pac-Man: steering rule | At each junction pick the neighbour tile nearest (straight line) to the target; never reverse, except on a mode change. | same | U | |
| 1981 | Galaga (Namco) | Choreographed entry paths into formation, dives, tractor-beam capture. | [Wikipedia](https://en.wikipedia.org/wiki/Galaga) | S | none searched |
| 1993 | Doom monster states | State table (sprite, duration, action, next): idle look, chase in 8 directions, attack if in sight, pain, death. | [p_enemy.c](https://sources.debian.org/src/doom/1.10-16/linuxdoom-1.10/p_enemy.c) | P (file), U (detail) | linuxdoom; GPL relicence 1999 per excerpt |

## 2. Search and pathfinding

| Year | Milestone | Technique (small version) | Source | Mark | Code, licence |
|---|---|---|---|---|---|
| 1959 | Moore, shortest path through a maze | Breadth-first wave from the start; walk back along falling numbers. | none read | U | trivial to write |
| 1959 | Dijkstra, Numerische Mathematik 1:269-271 | Expand the unvisited node of lowest cost so far. | [DOI](https://link.springer.com/doi/10.1007/BF01386390) | P | [PathFinding.js](https://www.npmjs.com/package/pathfinding), MIT |
| 1961 | Lee, maze routing (IRE Trans. EC-10) | BFS wave on a grid with obstacles; used for circuit wiring. | [Wikipedia](https://en.wikipedia.org/wiki/Lee_algorithm) | S | trivial to write |
| 1968 | Hart, Nilsson, Raphael: A* (IEEE TSSC 4(2):100-107) | Dijkstra ordered by cost so far plus an admissible estimate to the goal. | [paper copy](https://people.stfx.ca/jdelamer/courses/csci-564/_downloads/b2220c66675ddde471ca1795147b8e86/A_Formal_Basis_for_the_Heuristic_Determination_of_Minimum_Cost_Paths.pdf) | P | PathFinding.js, MIT; javascript-astar, not checked |
| 1986 | Khatib, artificial potential fields (IJRR 5(1)) | Sum an attraction to the goal and repulsion from obstacles; follow the gradient. Can stick in local minima. | [IEEE](https://ieeexplore.ieee.org/document/1087247) | S | trivial to write |
| 1990s | Tile grids plus A* in RTS (Dune II, Warcraft, StarCraft) | A* on the tile map, repath when blocked. Which title used what is not established. | none for the algorithm | U | |
| 1990s | Waypoint graphs in FPS | Hand-placed nodes and links; A* between nearest nodes. | none read | U | |
| 1994 | Stentz, D* (ICRA 1994) | Plan backwards from the goal; when a cost changes, repair only the affected part. | [CMU RI](https://www.ri.cmu.edu/publications/optimal-and-efficient-path-planning-for-partially-known-environments/) | P | not searched |
| 1998 | StarCraft harvester hack (Wyatt's account) | Workers ignore unit collision while mining, so they cannot jam. | [PC Gamer](https://pcgamer.com/starcraft-pathfinding-hack) | S | |
| 2000 | Snook, navigation meshes (Game Programming Gems, pp. 288-304) | A* over walkable triangles instead of points. | [Gems database](https://gameenginegems.com/gemsdb/article.php?id=92) | S | [three-pathfinding](https://github.com/perplex-gg/three-pathfinding) (a fork), not checked |
| 2002 | Koenig, Likhachev: D* Lite (AAAI-02) | Incremental A* from the goal (built on LPA*); simpler than D*, same behaviour. | [CMU RI](https://www.ri.cmu.edu/publications/d-lite) | P | not searched |
| 2004 | Botea, Müller, Schaeffer: HPA* | Cut the map into clusters, precompute entrance-to-entrance costs, search the small graph, refine. | [paper](https://webdocs.cs.ualberta.ca/%7emmueller/ps/hpastar.pdf) | P | not searched |
| 2007/2010 | Nash, Daniel, Koenig, Felner: Theta* | A* where a node may take its grandparent as parent if in line of sight: any-angle paths. | [JAIR](https://www.jair.org/index.php/jair/article/view/10676) | P | not searched |
| ~2009 | Mononen, Recast and Detour | Voxelise geometry, trace walkable regions, build a navmesh; Detour queries it. | [recast-navigation-js](https://www.npmjs.com/package/recast-navigation) | U (year) | wrapper MIT, Recast zlib (per listings) |
| 2010 | Mononen, "Simple Stupid Funnel Algorithm" (8 Mar) | String-pulling: tighten a left and right edge through the triangle corridor to get the taut path. | [excerpted copy](https://www.scribd.com/document/757181642/Simple-Stupid-Funnel-Algorithm-Pathfinding) | S | not checked |
| 2010 | Walker, "Dijkstra maps" (Brogue; article date U) | Flood distances from goals; creatures roll downhill. Scale by about -1.2 and reflood to flee; add maps to mix desires. | [drwjf note](https://drwjf.github.io/roc/notes/dijkstra.html), [BrogueCE](https://github.com/flend/BrogueCE) | S (credit), U (date, -1.2) | BrogueCE, not checked |
| 2011 | Harabor, Grastien: Jump Point Search (AAAI-11) | A* on uniform grids that skips symmetric nodes by jumping to forced-neighbour points. Optimal, no preprocessing. | [author page](https://users.cecs.anu.edu.au/~dharabor/publications.html) | P | PathFinding.js, MIT |
| 2025 | Duan and others, shortest paths faster than Dijkstra's sorting bound (theory, not games) | Theory result on directed shortest paths; no practical use at this size. | none read | U | |

## 3. Steering, crowds and group movement

| Year | Milestone | Technique (small version) | Source | Mark | Code, licence |
|---|---|---|---|---|---|
| 1987 | Reynolds, boids (SIGGRAPH; CG 21(4):25-34) | Each agent: avoid crowding, match neighbours' velocity, move to neighbours' centre. | [paper](https://www.red3d.com/cwr/papers/1987/SIGGRAPH87.pdf) | P | [golya/boidscanvas](https://github.com/golya/boidscanvas), MIT; [hughsk/boids](https://github.com/hughsk/boids), not checked |
| 1994 | Tu, Terzopoulos, artificial fishes (SIGGRAPH) | Simulated perception, intentions (flee, eat, school, mate) and muscle-driven swimming. | [paper](https://www.cs.princeton.edu/courses/archive/spr15/cos426/papers/Tu94.pdf) | P | none searched |
| 1995 | Blumberg, Galyean, directable creatures (SIGGRAPH) | A dog with layered control: a user can direct it at motivation, task or motor level. | [paper](https://www.cs.princeton.edu/courses/archive/spr01/cs598b/papers/blumberg95.pdf) | P | none searched |
| 1995 | Helbing, Molnár, social force model (PRE 51:4282) | Force = relax to desired velocity + exponential push from people and walls. | [arXiv](https://arxiv.org/pdf/cond-mat/9805244) | P | JS not searched successfully |
| 1995 | Vicsek and others (PRL 75:1226) | Constant speed; take the mean heading of neighbours plus noise; order appears suddenly. | [arXiv](https://arxiv.org/pdf/cond-mat/0611743) | P | trivial to write |
| 1998 | Fiorini, Shiller, velocity obstacles (IJRR 17(7)) | Forbid velocities that lead to collision if the other keeps its velocity; pick an allowed one. | [paper record](https://www.researchgate.net/publication/257213887_Motion_Planning_in_Dynamic_Environments_Using_Velocity_Obstacles) | S | |
| 1999 | Reynolds, steering behaviours (GDC, pp. 763-782): seek, flee | Desired velocity toward (or away from) target minus current velocity, clamped to max force. | [red3d](https://www.red3d.com/cwr/steer/gdc99/) (fetch blocked; citation from reference lists) | S (citation), U (formulae) | [Yuka](https://github.com/mugen87/yuka), MIT (npm listing); last push Feb 2025 |
| 1999 | same: arrive | Seek with speed scaled down inside a slowing radius. | same | U | Yuka |
| 1999 | same: wander | A target jittering on a circle held ahead of the agent. | same | U | Yuka |
| 1999 | same: pursuit, evasion | Seek or flee the target's predicted position. | same | U | Yuka |
| 1999 | same: obstacle avoidance, containment | Probe ahead; steer sideways from the nearest hit. | same | U | Yuka |
| 1999 | same: path and flow-field following | Steer back when the predicted position leaves the path tube; or match the field vector under you. | same | U | Yuka |
| 2002 | Couzin and others, zones model (J. Theor. Biol. 218:1-11) | Repel in the inner zone; else align in the middle and attract in the outer, with a blind cone and limited turn. Shows hysteresis. | [paper](https://jmvidal.cse.sc.edu/library/couzin02a.pdf) | P | not searched |
| 2006 | Treuille, Cooper, Popović, continuum crowds (SIGGRAPH) | A shared dynamic potential from goal, density and speed; everyone follows its gradient. | [paper](https://www.ccs.neu.edu/home/scooper/index_files/pub/treuille2006continuum.pdf) | P | not searched |
| 2008 | van den Berg and others, RVO (ICRA) | Velocity obstacles with each side taking half the avoidance, which stops oscillation. | [paper](https://www.cs.unc.edu/~geom/RVO/icra2008.pdf) | P | RVO2 |
| 2009/2011 | ORCA (ISRR 2009; book 2011; van den Berg, Guy, Lin, Manocha) | Each neighbour gives a half-plane of safe velocities; solve a small linear program. | [DOI](https://www.doi.org/10.1007/978-3-642-19457-3_1) | P | [RVO2](https://github.com/snape/RVO2) C++, Apache-2.0; JS port not checked |
| 2010 | Supreme Commander 2 flow fields | Sector-level route plus per-goal vector field with line-of-sight shortcut. **Disputed** whether it is true flow field. | [forum](https://wildfiregames.com/forum/topic/16018-supreme-commander-2-pathfinding/), [howtorts](https://howtorts.github.io/2014/01/04/basic-flow-fields.html) | S/U | [vonwolfehaus/flow-field](https://github.com/vonwolfehaus/flow-field), not checked |
| 2013 | Emerson, flow field tiles (Game AI Pro) | Tiled cost field, integration field (flood), flow field (point to cheapest neighbour), built only for tiles on the route. | [chapter record](https://www.semanticscholar.org/paper/Crowd-Pathfinding-and-Steering-Using-Flow-Field-Emerson/a5334e28ea30b1865b87c3881a310b4f702beac3) | S (year U) | [Tris666w](https://github.com/Tris666w/Flow-Field-Pathfinding), not checked |
| 2013/2015 | Fray, context steering (blog 2013; Game AI Pro 2, 2015) | Sample N headings; fill an "interest" and a "danger" array; mask dangerous ones, take the most interesting. | [chapter](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter18_Context_Steering_Behavior-Driven_Steering_at_the_Macro_Scale.pdf) | P | JS not found |

## 4. Decision making

| Year | Milestone | Technique (small version) | Source | Mark | Code, licence |
|---|---|---|---|---|---|
| 1971 | Fikes, Nilsson: STRIPS (IJCAI) | Actions with preconditions, add list, delete list; search for a sequence reaching the goal. | [IJCAI](https://ijcai.org/proceedings/1971/63) | P | |
| 1987 | Harel, statecharts | Nested and parallel states: the formal root of hierarchical FSMs. | none read | U | [XState](https://github.com/statelyai/xstate), licence not confirmed (MIT for an old npm version) |
| 1996 | Quake monsters (QuakeC) | Frame-by-frame functions chaining to the next think: stand, walk, run, attack. | [Quake wiki, legal](https://quakewiki.org/wiki/Legal_status) | U (detail) | GPL (engine); QuakeC notice caveat per excerpt |
| 1996 | Creatures (Grand; Norns) | Per-pet neural net plus simulated biochemistry and genome; learns from reward chemicals. Excerpt: 952 neurons, about 5000 links. | [Zucconi](https://www.alanzucconi.com/2020/07/27/the-ai-of-creatures/) | S | none searched |
| 1996 | Tamagotchi (Japan, 23 Nov) | Meters that decay over real time, care actions, life stages; rules, no learning. | [aipets history](https://aipets.com/learn/history-of-digital-pets-tamagotchi-to-ai) (weak source) | S | |
| 1995-96 | PF.Magic Dogz, Catz | Desktop pets with trainable-seeming behaviour; breeding in later Petz. Internals U. | [Wikipedia](https://en.wikipedia.org/wiki/PF.Magic) | S | |
| 1998 | Half-Life schedules | Condition bitflags pick a schedule (list of tasks); named conditions interrupt it. | [TWHL](https://twhl.info/wiki/page/Monsters_Programming_-_Schedules_and_Tasks) | S | Valve SDK: own licence, not checked |
| 2000 | The Sims: needs and smart objects | Objects advertise which needs they satisfy; the Sim scores adverts against its needs and runs the object's behaviour. | [Forbus, Wright notes](https://users.cs.northwestern.edu/~forbus/c95-gd/2001/Programming%20Objects%20in%20The%20Sims.pdf) | P | |
| 2001 | Black & White creature (Richard Evans) | Beliefs, desires, intentions; decision tree learnt from stroke/slap feedback; perceptron weights desire strength. | [Rabin slides](https://slidetodoc.com/artificial-intelligence-in-games-week-9-steve-rabin/) | S | |
| 2001 | Tozour, influence maps (Game Programming Gems 2) | Grid where each unit stamps decaying strength; read for danger, frontier, safety. Older in RTS. | [Mark, Game AI Pro 2 ch. 30](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter30_Modular_Tactical_Influence_Maps.pdf) | S | trivial to write |
| 2004/2005 | Halo 2 behaviour tree (Isla, GDC 2005) | Tree (strictly a DAG) of behaviours; priority children; each tick descends to what may run; hierarchical FSM/BT. | [GDC proceeding](https://gamedeveloper.com/programming/gdc-2005-proceeding-handling-complexity-in-the-i-halo-2-i-ai) | P (talk), U (game date 2004) | [Mistreevous](https://cdn.jsdelivr.net/npm/mistreevous@4.3.1/README.md), MIT (per mirror); behavior3js, not checked |
| 2005/2006 | F.E.A.R. GOAP (Orkin, GDC 2006) | 3-state FSM (Goto, Animate, UseSmartObject); A* over actions with preconditions/effects to reach a goal. | [paper](https://pages.cs.wisc.edu/~dyer/cs540/handouts/gdc2006_orkin_jeff_fear.pdf) | P (paper), U (game year 2005) | [kasoki/goap](https://github.com/kasoki/goap), MIT, archived |
| 2008 | Left 4 Dead AI Director (Booth) | Track each player's stress; cycle build-up, peak, relax by changing spawns and items. | [secondary](https://medium.com/@armoury_ale_0s/how-to-build-a-stalker-system-for-your-game-77ad2babb127) | S | |
| 2009 | Killzone 2 HTN bots (Guerrilla; Verweij, Straatman, Champandard) | Break compound tasks into primitives by methods with preconditions; layers: commander, squad, bot. Thesis 2007. | [slides](https://www.slideshare.net/guerrillagames/killzone-2-multiplayer-bots), [thesis](https://www.guerrilla-games.com/media/News/Files/VUA07_Verweij_Hierarchically-Layered-MP-Bot_System.pdf) | P | [htn-ai](https://www.pkgstats.com/pkg:htn-ai), MIT |
| 2009-2015 | Utility AI (Mark; Dill; IAUS with Lewis) | Score every action: product of response curves over inputs; take best or weighted random. | [GDC Vault 2010](https://www.gdcvault.com/play/1012410), [gameai.com](https://gameai.com/iaus.php) | P (2010), S (IAUS dates 2013/2015) | trivial to write |
| 2014 | Alien: Isolation two-level AI | A director that knows where you are points the alien to the area; the alien's tree hunts with its own senses; menace gauge sends it away. | [Thompson](https://www.aiandgames.com/p/revisiting-alien-isolation) | S | |
| 2014 | Shadow of Mordor Nemesis (Monolith) | Persistent enemies with traits and memories of encounters who rise in rank. **Patented** (US 10926179, granted 2021): do not copy the design. | [GameSpot](https://gamespot.com/articles/warner-bros-now-has-a-patent-for-shadow-of-mordors-nemesis-system/1100-6487210/) | S | patent |

## 5. Search over games and learned agents

| Year | Milestone | Technique (small version) | Source | Mark | Code, licence |
|---|---|---|---|---|---|
| 1992 | Tesauro, TD-Gammon | Neural value function trained by temporal differences in self-play. | [course slides](https://www.cs.cmu.edu/~mgormley/courses/10601-s19/slides/lecture24-rl.pdf) | S | |
| 2002 | Stanley, Miikkulainen: NEAT | Evolve weights and topology of small nets, protecting new species. | [Wikipedia](https://en.wikipedia.org/wiki/Neuroevolution_of_augmenting_topologies) | S | JS not searched |
| 2005 | NERO, rtNEAT (Stanley, Bryant, Miikkulainen) | Replace the worst agent with offspring of the best while the game runs. | [IEEE TEC paper](https://www.cse.unr.edu/~bdbryant/papers/stanley-2005-tec.pdf) | P | |
| 2006 | Coulom: Monte Carlo tree search | Grow a tree from random playouts, backing up results. | [author page](https://www.remi-coulom.fr/CG2006/) | P | |
| 2006 | Kocsis, Szepesvári: UCT | Choose children by mean value plus an exploration bonus (UCB1). | [DOI](https://dx.doi.org/10.1007/11871842_29) | P | |
| 2013 | Total War: Rome II campaign MCTS | MCTS to share a turn's budget among campaign tasks. | [Champandard 2014, record](https://stafforini.com/works/champandard-2014-monte-carlo-tree/) | S (game year U) | |
| 2013/2015 | DeepMind Atari DQN | Convolutional net learns action values from pixels with replayed experience. | [arXiv 1312.5602](https://arxiv.org/pdf/1312.5602) | P | |
| 2016 | AlphaGo | Policy and value nets guiding tree search; beat Lee Sedol 4-1 (Mar 2016). | [DeepMind blog](https://deepmind.google/blog/article/deep-reinforcement-learning) | S | |
| 2016 | Motion matching (Clavet, GDC; For Honor) | Each few frames jump to the mocap frame best matching current pose and desired path. Animation, not decision. | [GDC Vault](https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road) | P | not searched |
| 2018-19 | OpenAI Five (Dota 2) | Large-scale PPO self-play; beat world champions OG in April 2019. | [OpenAI](https://openai.com/index/openai-five-defeats-dota-2-world-champions) | P | PPO itself U |
| 2019 | AlphaStar (Nature 575:350) | Imitation then league multi-agent RL; Grandmaster, above 99.8% of ranked players. | [DeepMind](https://deepmind.google/research/breakthroughs/alphastar/) | P | |
| 2022 | GT Sophy (Nature 602, 10 Feb) | Deep RL racing with reward for sportsmanship; beat four top drivers. | [Nature](https://www.nature.com/articles/s41586-021-04357-7.pdf) | P | |
| 2023 | Park and others, generative agents | LLM plus memory stream: retrieve by recency, importance, relevance; reflect; plan. | [arXiv 2304.03442](https://arxiv.org/pdf/2304.03442) | P | [repo](https://github.com/joonspk-research/generative_agents), not checked |
| 2023 | Voyager (Minecraft) | LLM writes skills as code, keeps a skill library, sets its own curriculum. | none read | U | MineDojo/Voyager, not checked |
| 2025 | inZOI "Smart Zoi" (Krafton, NVIDIA ACE) | On-device small language model drives character choices. | [blog list](https://wanderfolk.ai/best-ai-npc-games-2026/) | S (year U) | |
| 2025 | SIMA 2 (DeepMind, 13 Nov) | Gemini-based agent that reasons and acts in 3D worlds, learning from its own play. | [DeepMind](https://deepmind.google/sima), [TechCrunch](https://techcrunch.com/2025/11/13/googles-sima-2-agent-uses-gemini-to-reason-and-act-in-virtual-world) | P | |
| 2026 | PUBG Ally co-play character | LLM teammate; in testing early 2026, no full release announced. | [blog list](https://arcanumrpgs.com/blog/games-with-ai-npcs/) | S (weak) | |

## 6. Perception

| Year | Milestone | Technique (small version) | Source | Mark | Code, licence |
|---|---|---|---|---|---|
| 1965 | Bresenham line | Integer walk of grid cells between two points: cheapest line-of-sight test. | none read | U | trivial to write |
| 1987 | Metal Gear (MSX) | Guards see you, state flips Normal to Alert until lost or beaten. | [Wikipedia](https://Www.Wikipedia.org/wiki/Metal_Gear_(video_game)) | S (year U; sight geometry U) | |
| 1998 | Metal Gear Solid | Vision cones drawn on radar; alert and evasion phases; radar off while alerted. | [manual](https://secure.cdn.us.playstation.com/manuals/classic/games/metal-gear-solid-manual-en.pdf) | S | |
| 1998 | Thief: The Dark Project (article by Leonard, 2003) | Several view cones plus raycasts and simple hearing feed a graded awareness per target that rises and decays; pseudo-senses share knowledge. | [article](https://www.gamedeveloper.com/programming/building-an-ai-sensory-system-examining-the-design-of-i-thief-the-dark-project-i-) | P (article), S (1998) | |
| 2000s | Stealth awareness ladder | Unaware, suspicious, searching, combat; a meter fills by distance, angle, light, motion. | none read | U | |
| 2013 | Splinter Cell: Blacklist (Walsh) | Four channels: visual, auditory, environmental, social. Excerpt does not give thresholds. | [GDC Vault](https://www.gdcvault.com/play/1020195/Modeling-AI-Perception-and-Awareness) | P (talk 2014), U (game 2013) | |
| - | Hearing model | Sound event with a radius; attenuate by path distance (flood fill) rather than straight line, so walls matter. | none read | U | |

## Ladder (oldest to newest; cost is for one creature of about 3000 particles)

**Costs are my estimates, not measurements and not from any source.** Assumption: plain JavaScript, typed arrays, one core,
60 frames/s (16.7 ms budget). The creature has **one brain** (runs once per tick, almost free) and **many particles** (where
the cost is). "O(N)" = one look-up per particle. Neighbour rules need a spatial hash: about N x 20 = 60 000 pair checks,
roughly 1-3 ms; all pairs (4.5 million) would not fit the frame. History order is not cost order: the last column says which is which.

| Step | Unlock (date of idea) | What switches on | CPU per frame | Cost rank |
|---|---|---|---|---|
| 1 | Tortoise / Braitenberg reflex (1948) | Body centre seeks light or cursor, recoils on touch; particles spring to the centre. | O(N), well under 1 ms | 1 |
| 2 | Flood fill (1959-61) | Finds food round walls on a coarse grid (64 x 64), recomputed only when the goal moves. | grid under 1 ms per replan; O(N) | 3 |
| 3 | A* (1968) | Same, aimed: a path for the body centre; particles follow. | usually cheaper than step 2 | 3 |
| 4 | Scripted pattern (1978) | Idle dances and formations; tempo rises as particles are lost. | O(N) | 1 |
| 5 | Mode clock and target rules (1980) | Moods: sulk (scatter), pester (chase), ambush ahead of the cursor, flee. | O(1) brain + O(N) | 1 |
| 6 | Boids (1987) | The body becomes a flock: separate, align, cohere. | spatial hash, 1-3 ms | 6 |
| 7 | State machine (1993) | Named states with transitions choose which lower steps run. | negligible | 1 |
| 8 | Senses with awareness meter (1998) | View cone, hearing radius, suspicion that rises and fades. One sensor, not per particle. | a few rays, negligible | 2 |
| 9 | Needs and smart objects (2000) | Hunger, boredom, rest; objects advertise; utility pick. | negligible | 2 |
| 10 | Behaviour tree (2005) | Composes the earlier skills with priorities. | negligible | 2 |
| 11 | Flow field / shared potential (2006) | All particles pour round obstacles, each reading one vector; density term makes them squeeze through gaps. | field 1-3 ms per update; O(N) read | 4 |
| 12 | GOAP or HTN (2006-09) | Chains actions: fetch key, open box, eat. | under 1 ms, only on replan | 3 |
| 13 | Reward learning (MENACE 1961 idea; games 2001-05) | Stroke and scold change action weights (perceptron or table). Cheap, so it can come earlier if the story wants. | negligible | 2 |
| 14 | Language model memory (2023) | Speaks, remembers, reflects. **Not computable in this budget**: needs a remote or large local model; fake it with templates if offline. | model-dependent | 7 |

ORCA (2011) is left off: it keeps separate agents from colliding, which a single body of particles does not need, and solving a
small linear program per particle would cost more than boids.

## Gaps and cautions

- Not verified at all: Moore 1959, Harel 1987, Bresenham 1965, waypoint graphs, awareness ladder, hearing model, Voyager, Duan and others 2025.
- Not covered by a source: LPA* as its own row, Rogue's monster chase, Dune II / Warcraft pathfinding, Age of Empires group movement (Pottinger), Forza Drivatar, OpenAI Five's PPO.
- Before using any code: open the repo's LICENSE, pick a tag, note the last commit. None of that was possible here.
- No instructions aimed at the reader were met in source excerpts. The search tool itself appends a "include sources" reminder.
