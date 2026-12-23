# Lineage of artificial life and self-organisation techniques, 1948 to 2026

Read date for every web source below: 2026-12-23. Exception: rows marked [PN] rest on an existing project research note
(`docs/research/2026-12-09_cellular-automata.md`, read 2026-12-09 by an earlier session) and were not re-read.

## How to read this

- **Year and milestone** = what the linked source says, as returned by a web search that summarises pages. Full papers were mostly NOT opened.
- **Technique** = my own short re-implementation recipe, from general knowledge of the method. It is a conclusion, not a quotation, and any
  numeric detail in it should be checked against the paper before use.
- **unverified** = the date or claim is not confirmed by a source I read, or only by a secondary one where noted.
- **Impl.** = a reference implementation. Licences come from the repo's own licence file (raw.githubusercontent.com, 2026-12-23); "none found"
  means no file under the usual names (treat as all rights reserved). Last-commit dates and hashes are in the pin table at the end.
  "-" = none looked for or none found.

## 1. Cellular automata and self-reproduction

| # | Year | Milestone | Technique | Primary source | Impl. (licence) |
|---|---|---|---|---|---|
| 1 | 1948 | von Neumann, "General and Logical Theory of Automata" (Hixon Symposium); Ulam suggested the cell lattice | Self-reproduction as constructor + description, the description copied as well as read. | [ASU Embryo Project](https://embryo.asu.edu/pages/john-von-neumanns-cellular-automata) | - |
| 2 | 1953 | Barricelli's numerical evolution experiments at IAS (published Methodos, 1954) | Numbers in a 1D world copy themselves at an offset given by their value; collisions mutate them; "symbio-organisms" persist. | [arXiv 1512.02100](https://www.arxiv.org/pdf/1512.02100), [logbook account, Nautilus](https://nautil.us/the-computer-maverick-who-modeled-the-evolution-of-life-234936) | - |
| 3 | 1966 | von Neumann, *Theory of Self-Reproducing Automata*, ed. Burks, Univ. of Illinois Press | 29-state CA with a universal constructor on the 4-neighbourhood. | [book scan](https://ia600507.us.archive.org/26/items/theoryofselfrepr00vonn_0/theoryofselfrepr00vonn_0.pdf) | - |
| 4 | 1968 | Codd, *Cellular Automata*, Academic Press (first explicit build: Hutton, 2009/2010) | 8-state rotationally symmetric CA; signals in sheathed wires drive a construction arm. | [Wikipedia](https://en.wikipedia.org/wiki/Codd%27s_cellular_automaton) (secondary) | [rule wiki](https://github.com/GollyGang/ruletablerepository/wiki/CoddsDesign) (none found) |
| 5 | 1970 | Conway's Game of Life, via Gardner, Scientific American, Oct 1970 | Binary grid, 8 neighbours: birth on 3, survival on 2 or 3. | [Stanford page](https://web.stanford.edu/class/sts129/Alife/html/Life.htm) | copy/life (BSD-style redistribution text) |
| 6 | 1970 | Gosper's glider gun (MIT) | Not a new rule: a pattern that grows without bound by emitting a glider every 30 steps. | [lexicon](https://playgameoflife.com/lexicon/Gosper_glider_gun) (secondary) | copy/life |
| 7 | 1978 | Greenberg and Hastings, excitable-media CA, SIAM J. Appl. Math. | Three states rest, excited, refractory; rest fires if a neighbour is excited. Gives spiral waves. | [Wikipedia](https://www.wikipedia.org/wiki/Greenberg-Hastings_cellular_automaton) (secondary) | - |
| 8 | 1983 | Wolfram, "Statistical mechanics of cellular automata", Rev. Mod. Phys. 55:601 | All 256 one-dimensional 3-neighbour rules as an 8-bit lookup. | [NKS notes](https://wolframscience.com/nksonline/page-880b/) | CellPyLib (Apache-2.0, Python) |
| 9 | 1984 | Margolus, "Physics-like models of computation", Physica D 10:81 | Update 2x2 blocks by lookup, shift the block grid every other step; conserves matter (sand, gas). | [PDF](https://fab.cba.mit.edu/classes/862.16/notes/computation/Margolus-1984.pdf) | - |
| 10 | 1984 | Langton, "Self-reproduction in cellular automata", Physica D 10:135 | Small 8-state loop with a circulating genome that extends an arm and closes a daughter loop. | [PDF](https://www-users.york.ac.uk/~gt512/BIC/langton84.pdf) | netomaton demo (Apache-2.0, Python) |
| 11 | 1986 | Langton, "Studying artificial life with cellular automata", Physica D 22:120; the ant is attributed to this work (**ant link unverified**) | Ant on a grid: turn right on white, left on black, flip the cell, step. | [PDF](https://www.gwern.net/doc/cs/cellular-automaton/1986-langton.pdf) | - |
| 12 | 1987 | Bak, Tang, Wiesenfeld, self-organised criticality, PRL 59:381 | Add grains; a cell with 4 or more topples one to each neighbour; avalanches follow a power law. | [Wolfram page](https://wolframscience.com/nksonline/page-989c/), [PN] | - |
| 13 | 1987 | Silverman's Wireworld [PN] | 4 states (empty, wire, head, tail); wire becomes head if 1 or 2 neighbours are heads. | [PN] (no link re-read; **unverified**) | Golly (GPL) [PN] |
| 14 | 1999 | Sayama, evoloop, Artificial Life 5(4):343 | 9-state, 5-neighbour loops that can dissolve; collisions make variants and smaller, faster copiers win. | [author page](https://bingweb.binghamton.edu/~sayama/sdsr/) | [author's Java applet](https://bingweb.binghamton.edu/~sayama/sdsr/java/) (not checked) |
| 15 | 2011 | Rafler, SmoothLife, arXiv 1111.1567 | Life with continuous states; neighbourhood is an inner disc and outer ring, sigmoid birth/survival intervals. | [arXiv](https://arxiv.org/abs/1111.1567) | ath92/smooth-life, rreusser/regl-smooth-life (both none found) |
| 16 | 2018 | Chan, Lenia, arXiv 1812.05433 (Complex Systems, 2019) | Convolve with a ring kernel, apply a bell-shaped growth function, add dt times growth, clip to 0..1. | [arXiv](https://arxiv.org/abs/1812.05433) | Chakazul/Lenia (MIT); AtsuyaTsuchida/lenia-webgl (MIT, WebGL2) |
| 17 | 2020 | Chan, "Lenia and Expanded Universe", ALife 2020 | More dimensions, several kernels and several channels. | [arXiv 2005.03742](https://arxiv.org/abs/2005.03742) | Chakazul/Lenia (MIT) |
| 18 | 2020 | Mordvintsev, Randazzo, Niklasson, Levin, Growing Neural CA, Distill | A tiny per-cell network reads Sobel-filtered neighbours and adds to 16 channels, random update mask; trained to grow and regrow an image. | [Distill](https://distill.pub/2020/growing-ca) | google-research/self-organising-systems (Apache-2.0); SwissGL NeuralCA demo (Apache-2.0, WebGL2) |
| 19 | 2020 | Randazzo et al., self-classifying MNIST digits, Distill | Same NCA; every cell converges on the label of the shape it is part of. | [Distill](https://distill.pub/2020/selforg/mnist/) | self-organising-systems (Apache-2.0) |
| 20 | 2021 | Niklasson, Mordvintsev, Randazzo, Levin, Self-Organising Textures, Distill | NCA trained against a texture-statistics loss, so it keeps repainting a texture. | [Distill](https://distill.pub/selforg/2021/textures) | self-organising-systems (Apache-2.0) |
| 21 | 2021 | Sudhakaran et al., 3D NCA artefacts and machines, ALife 2021 | 3D convolutional NCA grows voxel structures that regrow. | [arXiv 2103.08737](https://arxiv.org/abs/2103.08737) | shyamsn97/controllable-ncas (MIT, related, not the paper's repo) |
| 22 | 2022 | Mordvintsev, Randazzo, Fouts, Growing Isotropic NCA | Perception without a fixed up direction, so cells must break symmetry themselves. | [arXiv 2205.01681](https://arxiv.org/abs/2205.01681) | [project page](https://google-research.github.io/self-organising-systems/isonca) (Apache-2.0 repo) |
| 23 | 2022 | Plantec et al., Flow-Lenia, arXiv 2212.07906 | Lenia growth field becomes a flow that moves mass (conserved); rule parameters travel with the matter. | [arXiv](https://arxiv.org/abs/2212.07906) | erwanplantec/FlowLenia (none found) |
| 24 | 2022 | Mordvintsev, Niklasson, Randazzo, Particle Lenia (project page, 23 Dec 2022) | Each particle descends an energy: short-range repulsion minus growth of the ring-kernel field felt from others. | [project page](https://google-research.github.io/self-organising-systems/particle-lenia/) | SwissGL ParticleLenia demo (Apache-2.0, WebGL2) |
| 25 | 2023 | Pajouheshgar et al., Mesh NCA, arXiv 2311.02820 | NCA on mesh vertices for surface textures. SIGGRAPH 2024 venue **unverified**. | [arXiv](https://arxiv.org/abs/2311.02820) | - |
| 26 | 2024 | Faldor and Cully, Leniabreeder | Quality-diversity search over Lenia patterns, keeping one elite per behaviour niche. | [arXiv 2406.04235](https://arxiv.org/pdf/2406.04235) | maxencefaldor/Leniabreeder (MIT, JAX) |
| 27 | 2024 | Agüera y Arcas et al., Computational Life, arXiv 2406.19108 | Soup of random byte programs; pair, concatenate, run, split; self-replicators appear without a fitness function. | [arXiv](https://arxiv.org/abs/2406.19108) | paradigms-of-intelligence/cubff (Apache-2.0, C++) |
| 28 | 2024 | Kumar et al., ASAL, arXiv 2412.17799 | A vision-language model scores renders; search simulation parameters for a target, novelty or diversity. | [arXiv](https://arxiv.org/abs/2412.17799) | SakanaAI/asal (Apache-2.0, JAX) |
| 29 | 2025 | Miotti et al., Differentiable Logic CA, arXiv 2506.04912 | NCA whose update is a learned circuit of logic gates; binary at run time. | [arXiv](https://arxiv.org/abs/2506.04912) | - |
| 30 | 2025 | MaCE, mass-conserving CA dynamics, arXiv 2507.12306 | Each cell redistributes its mass to neighbours by a softmax of affinities. | [arXiv](https://arxiv.org/abs/2507.12306) | frotaur/MaceLenia (none found) [PN] |
| 31 | 2025 | Zhang, Risi, Darlow, Petri Dish NCA (Sakana; ALife 2025) | Several NCAs compete for one grid while each keeps learning by gradient descent. | [project page](https://sakana.ai/pd-nca/) | [pdnca page](https://sakanaai.github.io/pdnca/) (licence none found) |
| 32 | 2026 | Kim et al., Neural Particle Automata, arXiv 2601.16096 | NCA rule carried by moving particles that perceive neighbours by SPH-like sums. | [arXiv](https://arxiv.org/abs/2601.16096) | - |
| 33 | 2026 | Sakana "Digital Ecosystems", browser multi-species NCA (exact date **unverified**) | Interactive Petri Dish NCA in the browser with steering controls. | [announcement](https://sakana.ai/digital-ecosystem/) | SakanaAI/digital-ecosystem (Apache-2.0) |

## 2. Morphogenesis and pattern

| # | Year | Milestone | Technique | Primary source | Impl. (licence) |
|---|---|---|---|---|---|
| 34 | 1952 | Turing, "The chemical basis of morphogenesis", Phil. Trans. B 237:37 | Two reacting chemicals with unequal diffusion break a uniform state into spots or stripes. | [PDF](https://www.mit.edu/~kardar/research/seminars/EPB/Turing.pdf) | SwissGL ReactionDiffusion demo (Apache-2.0) |
| 35 | 1958 | Cahn and Hilliard, J. Chem. Phys. 28:258 | Conserved order parameter flows down a free-energy gradient: oil/water-like separation and coarsening. | [PDF](https://edisciplinas.usp.br/pluginfile.php/5847543/mod_folder/content/0/1958_CAHN_HILLIARD_cahn1958.pdf) | - |
| 36 | 1968 | Prigogine and Lefever, the Brusselator-type model, J. Chem. Phys. 48:1695 (**unverified**: citation only) | Autocatalytic two-species reaction that oscillates and patterns when fed. | [citation in a list post](https://www.mail-archive.com/peirce-l@list.iupui.edu/msg03896.html) | - |
| 37 | 1968 | Lindenmayer, L-systems, J. Theor. Biol. 18:280 | Rewrite every symbol of a string in parallel; draw it with turtle graphics. | [2025 retrospective](https://www.algorithmicbotany.org/papers/Lindenmayer2025.html) | nylki/lindenmayer (MIT, JS) |
| 38 | 1972 | Gierer and Meinhardt, Kybernetik 12:30 | Short-range activator, long-range inhibitor. | [PDF](https://jeti.uni-freiburg.de/studenten_seminar/term_paper_SS_22/gierer_meinhardt.pdf) (secondary term paper), [PMC account](https://pmc.ncbi.nlm.nih.gov/articles/PMC3363033) | pmneila/jsexp (BSD-style, related RD) |
| 39 | 1977 | Swift and Hohenberg, Phys. Rev. A 15:319 | One field: linear growth at one wavelength plus cubic saturation gives stripes and hexagons. | [thermodynamics review](https://ar5iv.arxiv.org/html/1610.00180) | - |
| 40 | 1981 | Witten and Sander, DLA, PRL 47:1400 | Random walkers stick on touching the cluster, giving fractal branches. | [PDF](https://ifisc.uib-csic.es/~tomas/MFCS/EdenDLA/PhysRevLett.47.1400.pdf) | jasonwebb DLA experiments (CC BY-NC-SA 4.0: ideas only) |
| 41 | 1990 | Prusinkiewicz and Lindenmayer, *The Algorithmic Beauty of Plants* | Parametric, context-sensitive and stochastic L-systems for growing plant forms. | [book PDF](https://algorithmicbotany.org/papers/abop/abop.pdf) | nylki/lindenmayer (MIT) |
| 42 | 1993 | Pearson, "Complex patterns in a simple system", Science 261:189 (Gray-Scott model) | u' = Du lap u - uv^2 + F(1-u); v' = Dv lap v + uv^2 - (F+k)v; F and k choose spots, mazes, dividing blobs. | [arXiv](https://arxiv.org/abs/patt-sol/9304003) | pmneila/jsexp (BSD-style, WebGL); jasonwebb playground (CC BY-NC-SA) |
| 43 | 1995 | Werner, slab model of dunes, Geology 23:1107 [PN] | Pick a sand slab, hop it downwind, deposit by probability and shadow, avalanche to repose angle. | [CSDMS](https://csdms.colorado.edu/wiki/Model:WDUNE) [PN] | aparis69/Desertscapes-Simulation (MIT) [PN] |
| 44 | 2010 | Jones, Physarum transport networks, Artificial Life 16(2):127 | Agents sense a trail map ahead-left, ahead, ahead-right, turn to the strongest, step, deposit; trail blurs and decays. | [UWE repository](https://uwe-repository.worktribe.com/output/980579) | SwissGL Physarum demo (Apache-2.0); nicoptere/physarum (Unlicense); Bewelge/Physarum-WebGL (MIT); fogleman/physarum (MIT text, Go) |
| 45 | 2015 (**unverified**) | Differential growth popularised (Nervous System "Floraform"; A. Hoff "differential line") | A polyline or mesh: neighbours attract, all nodes repel nearby ones, long edges split. | [2025 review arXiv](https://arxiv.org/html/2504.18040v1) | inconvergent/differential-line (MIT, Python); jasonwebb experiments (CC BY-NC-SA) |

## 3. Particle and swarm life

| # | Year | Milestone | Technique | Primary source | Impl. (licence) |
|---|---|---|---|---|---|
| 46 | 1959 | Grassé names stigmergy (termites), Insectes Sociaux | Agents coordinate by marking the environment and reacting to the marks. | [history (Theraulaz and Bonabeau)](https://apice.unibo.it/xwiki/bin/view/Publication/StigmergyhistoryArtificiallife5) | - |
| 47 | 1970 | Keller and Segel, slime-mould aggregation as instability, J. Theor. Biol. 26:399 (seen only in a citing list) | Cells secrete an attractant and climb its gradient; above a threshold they clump. | [cited in arXiv 2611.18783](https://arxiv.org/pdf/2611.18783) | - |
| 48 | 1972 | Berg and Brown, E. coli tracking, Nature 239:500 | Run straight, tumble to a random heading; tumble less often while the signal is rising. | [record](https://centre.santafe.edu/thermocomp/Chemotaxis_in_Escherichia_coli_analysed_by_three-dimensional_tracking) | - |
| 49 | 1984 | Braitenberg, *Vehicles*, MIT Press | Two sensors wired to two wheels (crossed or not, excite or inhibit) give apparent fear or attraction. | [MIT bookstore](https://mitpressbookstore.mit.edu/book/9780262581110) | - |
| 50 | 1987 | Reynolds, "Flocks, herds and schools", SIGGRAPH | Steer by separation, alignment, cohesion with local neighbours. | [PDF](https://www.cs.toronto.edu/~dt/siggraph97-course/cwr87) | three.js webgl_gpgpu_birds (MIT) |
| 51 | 1990 | Deneubourg et al., Argentine ant exploration and double bridge (authors/journal **unverified**) | Choose a branch with probability rising non-linearly in pheromone; reinforce; short paths win. | [ACO review](https://www.cs.princeton.edu/courses/archive/fall24/cos597C/bib2/Ant_colony_optimization.pdf) | - |
| 52 | 1992 | Dorigo, ant system (PhD thesis; journal version 1996) | Pheromone-weighted path building with evaporation, used as an optimiser. | [1996 paper](https://staff.washington.edu/paymana/swarm/dorigo96-itsmc.pdf) | - |
| 53 | 1995 | Vicsek et al., PRL 75:1226 | Constant speed; take the mean heading of neighbours plus noise; order appears as noise falls. | [arXiv](https://arxiv.org/abs/cond-mat/0611743) | - |
| 54 | 1995 | Toner and Tu, PRL 75:4326 | Continuum hydrodynamics of flocks: density and velocity fields. | [arXiv](https://arxiv.org/abs/adap-org/9506001) | - |
| 55 | 1995 | Kennedy and Eberhart, particle swarm optimisation | Each particle is pulled toward its own best and the swarm's best position. | [lecture notes](https://staff.washington.edu/paymana/swarm/dicaro_lecture2.pdf) (secondary) | - |
| 56 | 2002 | Couzin et al., zonal model, J. Theor. Biol. 218:1 | Repel, align, attract zones with blind angle; gives swarm, torus and polarised states. | [PDF](https://www.cs.princeton.edu/courses/archive/fall24/cos597C/bib/couzinKJRF.pdf) | [NetLogo model](https://ccl.northwestern.edu/netlogo/models/community/couzin) (not checked) |
| 57 | 2008 | Ballerini et al. (STARFLAG), PNAS 105:1232 | Each bird tracks its 6-7 nearest neighbours whatever the distance. | [arXiv](https://arxiv.org/abs/0709.1916) | - |
| 58 | 2009 | Sayama, Swarm Chemistry, Artificial Life 15(1):105 | Mixed kinds of boid-like particles, each with its own parameter "recipe"; they sort into structures. | [author page](https://bingdev.binghamton.edu/sayama/SwarmChemistry/) | author's Java app (licence not checked); no JS port found |
| 59 | 2014 | Rubenstein, Cornejo, Nagpal, 1024 Kilobots, Science 345 | Edge-following, gradient and local localisation assemble a given 2D shape. | [Harvard SEAS](https://seas.harvard.edu/news/self-organizing-thousand-robot-swarm) | - |
| 60 | 2015 | Cates and Tailleur review of motility-induced phase separation | Self-propelled particles that slow down when crowded clump with no attraction at all. | [PDF](https://annualreviews.org/doi/pdf/10.1146/annurev-conmatphys-031214-014710) | - |
| 61 | about 2016 | Ventrella, "Clusters" (his earlier two-type version: 1990s, MIT Media Lab) | Several colours; an asymmetric matrix sets attraction or repulsion between each pair. | [author](https://www.ventrella.com/Clusters/intro.html) | - |
| 62 | 2016 | Schmickl et al., Primordial Particle Systems, Sci. Rep. 6:37969 | Count neighbours left and right; turn by alpha + beta x N x sign(right - left); move at fixed speed. Gives cell-like life cycles. | [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5346932) | - |
| 63 | after 2016 (date **unverified**) | Tom Mohr's "Particle Life" popularises the Clusters idea | Matrix force with a universal short-range repulsion and friction. | [Ventrella's account](https://ventrella.com/Clusters/) | hunar4321/particle-life (MIT, JS); SwissGL ParticleLife demo (Apache-2.0); cazala/party (MIT); tom-mohr/particle-life-app (GPL-3.0) [PN] |

## 4. Digital evolution and ecosystems

| # | Year | Milestone | Technique | Primary source | Impl. (licence) |
|---|---|---|---|---|---|
| 64 | 1975 | Holland, genetic algorithm, *Adaptation in Natural and Artificial Systems* (publisher of first edition **unverified**) | Population of strings; fitness-proportional choice, crossover, mutation. | [lecture notes](https://staff.washington.edu/paymana/swarm/dicaro_lecture2.pdf) (secondary) | - |
| 65 | 1991 | Ray, Tierra (paper title "An approach to the synthesis of life" **unverified**) | Self-copying machine code in shared memory; mutation and a reaper; parasites evolve. | [Ray paper PDF](https://faculty.cc.gatech.edu/~turk/bio_sim/articles/tierra_thomas_ray.pdf) | olivierzach/tierra-web (none found); [tierraweb](https://sourceforge.net/projects/tierraweb/) (MIT per listing, not read) |
| 66 | 1993 | Avida first version (Ofria, Adami, Brown); described in Artificial Life 10:191, 2004 | Each program has its own memory and CPU; solving logic tasks earns extra cycles. | [2004 paper record](https://gpbib.cs.ucl.ac.uk/gp-html/ofria_2004_AL.html) | Avida-ED UI, DBlackwood/AvidaED_user_interface (GPL-3.0) |
| 67 | 1994 | Yaeger, PolyWorld, Artificial Life III | Agents with genome-built neural nets and vision eat, fight, mate; no explicit fitness. | [later review](https://arxiv.org/pdf/1710.06055) | polyworld/polyworld (Apple Public Source License 2.0, C++) |
| 68 | 1994 | Sims, evolving virtual creatures, SIGGRAPH | A directed-graph genome grows both block body and neural controller; select by task. | [author page](https://karlsims.com/evolved-virtual-creatures.html) | - |
| 69 | 1996 | Framsticks started (late 1996, Komosinski and Ulatowski) | Stick bodies, muscles, sensors and neurons evolved from text genotypes. | [framsticks.com](https://framsticks.com) | freeware; licence **not confirmed** |
| 70 | 1996 | Grand, Cliff, Malhotra, *Creatures* (report CSRP434; game late 1996) | Genome builds a lobed neural net plus a biochemistry of drives and reactions that steers learning. | [report](https://www.sussex.ac.uk/informatics/cogslib/reports/csrp/csrp434.pdf) | openc2e/openc2e (LGPL-2.1) |
| 71 | 2002 | Stanley and Miikkulainen, NEAT, Evol. Comput. 10:99 | Evolve network weights and topology from minimal, with gene history markers and speciation. | [Stanley thesis](https://nn.cs.utexas.edu/downloads/papers/stanley.phd04.pdf) | wagenaartje/neataptic (MIT, JS) |
| 72 | 2007 | Stanley, CPPNs (venue of the paper **unverified**) | A small net mapping coordinates to colour or material paints regular, symmetric bodies. | [citation](https://www.wikipedia.com/wiki/HyperNEAT) (secondary) | neataptic (MIT, partial) |
| 73 | 2009 | Stanley, D'Ambrosio, Gauci, HyperNEAT, Artificial Life 15(2):185 | A CPPN queried over pairs of neuron positions writes a large network's weights. | [citation](https://www.wikipedia.com/wiki/HyperNEAT) (secondary) | - |
| 74 | 2011 | Lehman and Stanley, novelty search, Evol. Comput. 19(2):189 | Select for behaviour unlike the archive, ignore the objective. | [record](https://gpbib.cs.ucl.ac.uk/gp-html/Lehman_2011_EC.html) | - |
| 75 | 2013 | Cheney, MacCurdy, Clune, Lipson, evolved soft robots, GECCO | CPPN assigns voxel materials (muscle, tissue, bone); evolve for speed. | [PDF](https://www.uvm.edu/neurobotics/pubs/pdf/2013_CheneyMacCurdyCluneLipson_UnshacklingEvolution_GECCO.pdf) | EvolutionGym/evogym (MIT, related 2D voxel bench) |
| 76 | 2015 | Mouret and Clune, MAP-Elites, arXiv 1504.04909 | Grid of behaviour niches, each keeping its best; mutate elites. | [arXiv](https://arxiv.org/abs/1504.04909) | icaros-usc/pyribs (MIT, Python) |
| 77 | 2019 | Wang et al., POET, arXiv 1901.01753 | Co-evolve environments and agents, transferring agents between them. | [arXiv](https://arxiv.org/pdf/1901.01753) | uber-research/poet (Apache-2.0) |
| 78 | 2020 | Kriegman et al., xenobots, PNAS | Evolve designs in simulation, build from frog cells. | [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC6994979) | skriegman/reconfigurable_organisms (CC0) |
| 79 | 2021 | Kriegman et al., kinematic self-replication in xenobots, PNAS | Moving bodies push loose cells into piles that become new bodies. | [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC8670470) | - |
| 80 | 2016/17 to 2022 | The Bibites (L. Caussan): start 2016 or 2017 (sources differ), 0.3.0 June 2021, 0.5.0 Dec 2022 | Creatures with evolving body traits and neural net in a food world. | [site](https://thebibites-website.pages.dev/), [itch.io](https://thebibites.itch.io/) | open-source status **unverified**. Open alternative: MaxRobinsonTheGreat/LifeEngine (GPL-3.0, JS) |

## 5. Metabolism, membranes, minimal cells

| # | Year | Milestone | Technique | Primary source | Impl. (licence) |
|---|---|---|---|---|---|
| 81 | 1948 | Ashby's homeostat (completed March 1948; "Design for a Brain", Electronic Engineering, Dec 1948) | When essential variables leave bounds, rewire at random until they stay in. | [Wikipedia](https://en.wikipedia.com/wiki/Homeostat) (secondary) | - |
| 82 | 1952 to 1971 | Gánti's chemoton (idea 1952, book 1971; English 2003) | Three coupled cycles: metabolism, template copying, membrane growth; divide when the membrane doubles. | [Wikipedia](https://en.wikipedia.org/wiki/Chemoton) (secondary) | - |
| 83 | 1974 | Varela, Maturana, Uribe, autopoiesis model, BioSystems 5:187 | On a lattice a catalyst turns substrate into links that bond into a membrane, which decays and is repaired. | [text](https://apice.unibo.it/xwiki/bin/view/Publication/AutopoiesisBiosystems5) | none in JS found; [1997 re-implementation notes](https://ideas.repec.org/p/wop/safiwp/97-02-012.html) (it needed an extra bond-inhibition rule) |
| 84 | 1983 | Watson and Lovelock, Daisyworld, Tellus 35B:284 | Dark and light daisies change albedo and so regulate planet temperature. | [PDF](https://www.iai.ga.a.u-tokyo.ac.jp/mizo/iwata/edumaterial/Biological%20homeostasis%20of.pdf) | doup/daisyworld.js (none found) |
| 85 | 1991 | Fontana, "Algorithmic chemistry" (AlChemy), Artificial Life II | Molecules are lambda expressions; a collision applies one to the other and yields a new one. | [context](https://par.nsf.gov/servlets/purl/10634736) | - |
| 86 | 1999 | Ono and Ikegami, self-maintaining, dividing protocell, ECAL 99 | Lattice stochastic chemistry: membrane molecules self-assemble; cells grow and split. | [arXiv](https://arxiv.org/abs/adap-org/9905002) | - |
| 87 | 2001 | Dittrich, Ziegler, Banzhaf, "Artificial chemistries, a review", Artificial Life 7(3):225 | Frame: set of molecules, reaction rules, reactor algorithm. | [PDF](https://typeset.io/pdf/artificial-chemistries-a-review-2jvfmhq9oc.pdf) | - |
| 88 | 2002 | Hutton, Squirm3, Artificial Life 8(4):341 | Typed, stateful atoms bond and change state by local rules; template strands replicate. | [PDF](https://faculty.cc.gatech.edu/~turk/bio_sim/articles/hutton_rep_molecules.pdf) | none found |
| 89 | 2012 | Karr et al., whole-cell model of M. genitalium, Cell 150:389 | 28 process sub-models stepped against shared state. | [PubMed](https://pubmed.ncbi.nlm.nih.gov/22817898/) | CovertLab/WholeCell (no licence file found) |
| 90 | 2020 | Macklin et al., E. coli whole-cell model, Science (paper **not seen**) | Same modular scheme, larger. | [review](https://pmc.ncbi.nlm.nih.gov/articles/PMC7426639) | CovertLab/wcEcoli (non-commercial only) |
| 91 | 2022 | Thornburg et al., JCVI-syn3A 3D kinetic model, Cell 185:345 | Stochastic reaction-diffusion on a 3D lattice coupled to metabolism ODEs. | [PDF](https://par.nsf.gov/servlets/purl/10336711) | Luthey-Schulten-Lab/Minimal_Cell (no licence file found) |
| 92 | 2026 | "Bringing the genetically minimal cell to life on a computer in 4D", Cell (Thornburg, Maytin, Luthey-Schulten et al.) | Full cell cycle with growth and division; 4-6 days on two HPC GPUs per cycle. | [JCVI](https://www.jcvi.org/publications/bringing-genetically-minimal-cell-life-computer-4d), [bioRxiv](https://www.biorxiv.org/content/10.1101/2025.06.10.658899.full.pdf) | not for browsers |

## 6. Shape-shifting and morphing bodies

| # | Year | Milestone | Technique | Primary source | Impl. (licence) |
|---|---|---|---|---|---|
| 93 | 1977 | Gingold and Monaghan (and Lucy), SPH, MNRAS 181:375 | Fields are kernel-weighted sums over neighbouring particles. | [history](https://wikipedia.com/wiki/Smoothed-particle_hydrodynamics) (secondary) | - |
| 94 | 1982 | Blinn, blobby surfaces (metaballs), ACM TOG 1(3):235 | Sum a falloff per particle; draw the iso-surface. | [PDF](https://www.cs.jhu.edu/~misha/Fall25/Readings/Blinn82.pdf) | three.js webgl_marchingcubes (MIT) |
| 95 | 1983 | Reeves, particle systems, ACM TOG 2(2):91 | Emit, age, move and kill many stochastic particles. | [PDF](https://www.cs.princeton.edu/courses/archive/spr15/cos426/papers/Reeves83.pdf) | three.js (MIT) |
| 96 | 1986 | Brackbill and Ruppel, FLIP, J. Comp. Phys. 65:314 | Particles carry velocity; grid solves; particles take back the change. | [MPM history](https://en.wikipedia.com/wiki/Material_point_method) | dli/fluid (MIT, WebGL); matthias-research 18-flip.html (MIT header) |
| 97 | 1994 | Sulsky, Chen, Schreyer, material point method, CMAME 118:179 | Particles hold deformation history; a background grid does momentum each step. | [PDF](https://users.cs.utah.edu/~mhall/cs6963s09/lectures/Sulsky_1994.pdf) | - |
| 98 | 1997 | McCann displacement interpolation; used in graphics by Bonneel et al. 2011; Cuturi 2013 Sinkhorn (all via secondary citations) | Match source and target points by optimal transport and move each along its straight line. | [citing paper](https://arxiv.org/pdf/2603.04232) (secondary) | PythonOT/POT (MIT, Python) |
| 99 | 1999 | Stam, Stable Fluids [PN] | Semi-Lagrangian advection, then pressure projection on a grid. | [PN] (no link re-read; **unverified**) | PavelDoGreat/WebGL-Fluid-Simulation (MIT) |
| 100 | 2003 | Müller, Charypar, Gross, interactive SPH, SCA | Density, pressure and viscosity sums for real-time water. | [SIGGRAPH history](https://history.siggraph.org/?p=103633) | - |
| 101 | 2005 | Müller et al., shape matching, ACM TOG 24(3):471 | Fit the best rotation of the rest shape to current points and pull points to those goals. | [PDF](https://cg.informatik.uni-freiburg.de/publications/2005_SIGGRAPH_deformationShapeMatching.pdf) | matthias-research ten-minute-physics (MIT headers; soft-body demo is PBD) |
| 102 | 2005 | Zhu and Bridson, "Animating sand as a fluid", SIGGRAPH | FLIP with friction and cohesion terms for sand. | [PDF](https://www.cs.ubc.ca/~rbridson/docs/zhu-siggraph05-sandfluid.pdf) | - |
| 103 | 2006 | Müller et al., position based dynamics, VRIPHYS | Predict positions, project constraints iteratively, derive velocity. | [Eurographics library](https://diglib.eg.org/items/deb0a7a1-2ddf-496f-889a-fe0df1feeb73) | matthias-research/pages (MIT headers) |
| 104 | 2013 | Macklin and Müller, position based fluids, ACM TOG 32(4) | Density kept by a PBD constraint; large stable steps. | [SIGGRAPH history](https://history.siggraph.org/?p=108378) | - |
| 105 | 2013 | Stomakhin et al., MPM snow, ACM TOG 32(4) | MPM with elasto-plastic limits and hardening. | [PDF](https://www.math.ucdavis.edu/~jteran/papers/SSCTS13.pdf) | Czxck001/webgl-snow (MIT, WebGL) |
| 106 | 2016 | Klár et al., Drucker-Prager sand, SIGGRAPH [PN] | MPM with a friction-cone plasticity return for sand. | [PDF](https://www.math.ucla.edu/~cffjiang/research/sand/paper.pdf) | - |
| 107 | 2018 | Hu et al., MLS-MPM, ACM TOG 37(4) | MPM transfers with affine velocity fields, shorter code and about 2x faster. | [PDF](https://www.math.ucla.edu/~cffjiang/research/mlsmpm/hu2018mlsmpm.pdf) | nialltl/incremental_mpm (MIT, C#); yuanming-hu/taichi_mpm (MIT-style text); matsuoka-601/WebGPU-Ocean (MIT, WebGPU only) |

## Ladder

My proposal, not from a source. **No cost here was measured**; all are estimates for 5 000 to 30 000 particles in WebGL2 on a phone.

Shared plumbing: particle state in float textures (30 000 fits 174 x 174); needs `EXT_color_buffer_float`, and splatting into float
targets needs blending support (use RGBA16F, or check `EXT_float_blend`). WebGL2 has no compute shaders, so all-pairs neighbour work is
N^2 (25 million per step at 5 000, 900 million at 30 000: the second is not viable). Prefer **splat to a grid texture, blur, then sample**
(roughly linear in N plus grid cells). Exact neighbours need a bucketed grid, which is the most expensive piece to build.

| Step | Year | Unlock | What the creature gains | Cost estimate and notes |
|---|---|---|---|---|
| 1 | 1948 | Homeostat (81) | Internal variables (energy, warmth); random re-wiring of behaviour weights when out of bounds. | Trivial, CPU. |
| 2 | 1952 | Reaction-diffusion skin (34, 42) | Spots and stripes; particles take colour from the field. | 256^2 grid, 4-16 passes per frame. Low to medium. Run every other frame if hot. |
| 3 | 1970 | Life-like or excitable CA (5, 7) | Pulses and flicker travelling across the body. | 128^2-256^2, one pass at 10-20 Hz. Very low. |
| 4 | 1981 | DLA and L-system growth (40, 37) | First limbs: particles lock onto a branching skeleton. | Generate targets on CPU once; GPU only springs toward them. Low. True on-GPU DLA is slow. |
| 5 | 1982-83 | Particle body with metaball rendering (94, 95) | It sheds, ages and looks like one soft body. | Screen-space splat plus threshold at half resolution. Low; fill rate is the limit, keep sprites small. |
| 6 | 1987 | Flocking (50) | Coherent motion; optional topological version (57). | Grid-averaged velocity and density (field boids): low. Exact 7 nearest: high, skip on phones. |
| 7 | 1975-94 | Genome and selection (64, 68) | Parameters of steps 1-6 become a genome; offspring compete. | CPU; cheap if fitness is one live creature or the user's choice. Parallel evaluation is not affordable. |
| 8 | 1996 | Biochemistry and drives (70) | Hunger, reward, learning from touch. | 10-50 chemicals in JS per tick. Trivial. Write our own; openc2e is LGPL. |
| 9 | 2005-06 | Shape matching / PBD (101, 103) | A body that holds a form, deforms when poked, recovers. | 1-64 clusters; rotation from a mip-style or CPU reduction. Medium; avoid GPU readback each frame. |
| 10 | 2010 | Physarum trails (44) | Foraging tendrils and self-made networks. | Agents = the particles; 512^2 trail map with 3 samples each. Medium-low; very good value at 30 000. |
| 11 | 2016 | Particle Life / PPS (61-63) | Cells, membranes and organelles from type forces. | All-pairs at 3 000-5 000 only; for 30 000 use per-type density fields (approximate, loses crisp membranes). PPS needs left/right counts, so exact neighbours. Medium to high. |
| 12 | 2018 | MLS-MPM sand and water (107) | Melt to water, set to sand, re-form. | Heaviest. 2D with 5 000-15 000 particles on a 64^2-128^2 grid, several substeps, is plausible; 3D at 30 000 on a phone is doubtful. Needs float blending for particle-to-grid. |
| 13 | 2020 | Neural CA regrowth (18) | Damage heals into a learned shape that particles follow. | 64^2-96^2, 16 channels in 4 textures, small network in shader. Medium; train offline on a PC, ship weights. |
| 14 | 2022-26 | Particle Lenia / Flow-Lenia / particle NCA (24, 23, 32) | Living sub-organisms that move and divide, mass conserved, genome carried by the matter. | Particle Lenia all-pairs: a few thousand at most; field approximation beyond. Do one of these, not all. Medium-high. |

Steps 2, 3, 6, 10 and 13 share the grid-field pipeline; build that first. Do not run every unlocked layer at full rate: give each an update
rate and let the newest one take the budget.

## Pins (default-branch head as read 2026-12-23; tags were not checked, so pin a tag or commit before any vendoring)

Read from `https://github.com/<repo>/commits.atom` via a page summariser.

| Repo | Last commit | Hash | Licence |
|---|---|---|---|
| google/swissgl | 2026-11-25 | 90ad5a7 | Apache-2.0 |
| mrdoob/three.js | 2026-12-22 | 21a2e131 | MIT |
| chrxh/alien (C++/CUDA particle ALife, not listed above) | 2026-12-21 | d8c506e | BSD-3-Clause |
| PythonOT/POT | 2026-12-15 | f039aef | MIT |
| icaros-usc/pyribs | 2026-11-23 | 29fa9b0 | MIT |
| openc2e/openc2e | 2026-10-07 | dfcd46f | LGPL-2.1 |
| matthias-research/pages | 2026-10-06 | bfc4b63 | no repo licence file; MIT header in the two files read |
| cazala/party | 2026-07-23 | 5966de5 | MIT |
| AtsuyaTsuchida/lenia-webgl | 2026-07-10 | af28a86 | MIT |
| google-research/self-organising-systems | 2026-01-09 | 3d5547c | Apache-2.0 |
| SakanaAI/asal | 2025-10-23 | 677ba0e | Apache-2.0 |
| paradigms-of-intelligence/cubff | 2025-08-17 | f212e84 | Apache-2.0 |
| matsuoka-601/WebGPU-Ocean | 2025-06-09 | 3bd9327 | MIT |
| EvolutionGym/evogym | 2025-06-05 | f63c649 | MIT |
| maxencefaldor/Leniabreeder | 2025-04-02 | 2d7bd13 | MIT |
| pmneila/jsexp | 2025-01-30 | 09dca94 | BSD-style redistribution text |
| PavelDoGreat/WebGL-Fluid-Simulation | 2024-11-12 | a2d2929 | MIT |
| MaxRobinsonTheGreat/LifeEngine | 2024-09-08 | 15bb2fe | GPL-3.0 |
| hunar4321/particle-life | 2024-08-29 | 2562787 | MIT |
| nylki/lindenmayer | 2024-07-03 | 94939c5 | MIT |
| erwanplantec/FlowLenia | 2024-02-08 | dce428c | none found |
| jasonwebb/2d-diffusion-limited-aggregation-experiments | 2024-01-19 | b138f9b | CC BY-NC-SA 4.0 |
| ath92/smooth-life | 2023-12-29 | af33a92 | none found |
| jasonwebb/reaction-diffusion-playground | 2023-06-24 | b2abbe7 | CC BY-NC-SA 4.0 |
| jasonwebb/2d-differential-growth-experiments | 2023-06-24 | 3d846dd | CC BY-NC-SA 4.0 |
| lantunes/netomaton | 2023-01-14 | ac1e009 | Apache-2.0 |
| Bewelge/Physarum-WebGL | 2022-09-12 | e621c3e | MIT |
| Chakazul/Lenia | 2022-03-15 | adfc542 | MIT |
| yuanming-hu/taichi_mpm | 2022-02-23 | 3a680ab | MIT-style text |
| nicoptere/physarum | 2022-01-21 | da6536f | Unlicense |
| fogleman/physarum | 2020-12-05 | 704dda7 | MIT text |
| uber-research/poet | 2020-04-20 | 8669a17 | Apache-2.0 |
| copy/life | 2019-05-09 | 924c90a | BSD-style redistribution text |
| Czxck001/webgl-snow | 2019-05-15 | 864c94e | MIT |
| nialltl/incremental_mpm | 2019-04-29 | 2c46592 | MIT |
| wagenaartje/neataptic | 2018-06-09 | ae93263 | MIT |
| inconvergent/differential-line | 2018-05-23 | d951ed4 | MIT |
| dli/fluid | 2016-06-29 | ac3ee551 | MIT |
| doup/daisyworld.js | 2015-01-10 | 9477b70 | none found |

Not date-checked: CellPyLib, polyworld, Avida-ED UI, skriegman/reconfigurable_organisms, shyamsn97/controllable-ncas, CovertLab, Luthey-Schulten-Lab,
rreusser/regl-smooth-life, olivierzach/tierra-web, SakanaAI/digital-ecosystem, and the [PN] repos.
SwissGL demo files confirmed to exist: ParticleLenia.js, ParticleLife.js, ParticleLife3d.js, Physarum.js, ReactionDiffusion.js, NeuralCA.js
(none of them was run or read).
