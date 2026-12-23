# Digital physics for artificial worlds: how ALife and simulation research defines native base laws

Research date: 2026-12-23. Method: 16 web-search calls; no page was fetched and read in full. Every source below carries a tag saying how it was read:

- **[E]** = excerpts of the paper/page's own text, as returned by the search tool (partial reading of the primary text, not the full paper).
- **[A]** = abstract or publisher preview only.
- **[S]** = secondary source (tutorial, encyclopaedia, review, third-party summary) describing the original work.

The year of each item is given in brackets. Repository licences: **no licence file was opened for any repository mentioned here; all licences are unverified.**

In each law's findings, items are grouped as numbered "ways" (distinct published implementations). "Enabled" and "cost" statements are in Cited Findings only when the source itself states them; otherwise they are under Inferences.

---

## 1. Space and distance: which topologies have been used, and what does each enable or prevent?

### Takeaway
At least six distinct "spaces" are published: one shared linear memory (Tierra), a lattice of private cells (Avida, CA), a no-geometry well-mixed reactor (artificial chemistries, Avida's mass-action mode, BFF soup), continuous space (Lenia, particle systems, Swarm Chemistry), graphs (evolutionary graph theory, graph rewriting), and abstract similarity/shape spaces (tags, templates, immune shape space). The repeated finding is that locality slows takeover and raises diversity, while well-mixed space gives fast, clean selection but no bodies and no neighbourhoods.

### Cited Findings

**Way 1 — Linear shared memory ("soup")**
- Tierra's world is a block of RAM called the soup, about 60,000 bytes in most runs, each creature occupying a block of it; space is the "material" resource and CPU time the "energy" resource. [1991/1992] — [Ray, SFI working paper 92-08-042, E](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/f3/9c/f39c1307-606e-44d8-961a-c16c5c1cfbef/92-08-042.pdf); [CMU AI repository package note, S](https://www.cs.cmu.edu/afs/cs/project/ai-repository/ai/areas/alife/systems/tierra/0.html)
- Enabled: creatures have write protection only on their own block and daughter block; reading and executing a neighbour's code is not protected, which Ray called a semi-permeable membrane, and which is what makes parasites possible. — [omnipedia "Artificial Life Platforms", S](https://omnipedia.tech/wiki/artificial-life-platforms)
- Enabled: "sloppy" replicators incorporate other programs' code into their copies, producing new programs without mutation. — [raids.org Tierra introduction, S](http://raids.org/files/evolut/tera.htm)
- Dead code is not erased when a creature is killed; only its allocation is removed, so the soup retains residue. [1991] — [Ray, "An Approach to the Synthesis of Life", E](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf)

**Way 2 — Lattice of private cells (one organism per cell)**
- Avida: N cells, at most one organism per cell; two topologies were offered in 2004, a 2D grid with Moore neighbourhood (8 neighbours) and a fully connected ("well-stirred"/"mass action") topology. Offspring replace a neighbour ("replace random" or "replace oldest", with preference for empty cells). [2004] — [Ofria & Wilke, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf)
- Enabled/cost stated by the authors: fully connected setups "allow for exponential growth of new genotypes with a competitive advantage"; local neighbourhoods are "more akin to a Petri dish", the spatial separation "puts limits on growth rates and allows for a slightly more diverse population". [2004] — [Ofria & Wilke, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf)
- Cost/prevented: in most Avida experiments organisms cannot read or write each other's genomes, "so that Tierra-style parasites cannot form" (configurable). All interaction then reduces to indirect competition for space. [2004] — [Ofria & Wilke, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf)
- The Avida world is a fixed-size toroidal grid; the number of cells sets the maximum population; in a well-mixed population "any cell may be chosen, rendering the toroidal structure meaningless". [2017] — [LaBar/Adami et al., Phil. Trans. R. Soc. A, E](https://royalsocietypublishing.org/rsta/article/375/2109/20160350/58820)
- The torus was chosen "to avoid boundary effects"; both torus and well-stirred reactor are isotropic and homogeneous, i.e. a single-niche environment. [2002] — [Adami, arXiv physics/0209081, E](https://arxiv.org/html/physics/0209081v1)

**Way 3 — Well-mixed reactor (no geometry, "0-dimensional")**
- In the Dittrich–Ziegler–Banzhaf framework the reactor is "in most cases" a well-stirred tank, often with inflow and outflow; there, the probability that a molecule takes part in a reaction is independent of its position; in a reactor with topology it depends on the neighbourhood. [2001] — [Dittrich, Ziegler & Banzhaf, "Artificial Chemistries — A Review", E (mirror PDF)](https://attachments.are.na/19146218/b5bc95c4b9b59a8d1de3663acef80932.pdf?1669383019); journal page: [A](https://direct.mit.edu/artl/article/7/3/225/2373/Artificial-Chemistries-A-Review)
- Banzhaf & Yamamoto's taxonomy of virtual artificial chemistries: well-stirred, spatially resolved (2D/3D), and compartmentalised (nested containers). [2015] — [Yamamoto talk slides for the book "Artificial Chemistries", E](http://www.cs.mun.ca/~banzhaf/laryamamoto/talkECSO2015.pdf)
- Measured trade-off in the BFF "primordial soup" (random Brainfuck-family tapes that pair, concatenate, execute, split): in the well-mixed soup of size n a self-replicator "typically takes over at least half of the soup in about log n steps"; in a 2D soup (240×135 tapes, interaction only within distance 2 per axis) takeover takes a number of epochs proportional to the grid side, sqrt(n). Self-replicators emerge in 0D, 1D and 2D; the spatial versions show "more interesting behaviours such as competition for space between different self-replicators". [2024] — [Agüera y Arcas et al., arXiv:2406.19108, E](https://arxiv.org/html/2406.19108v2)

**Way 4 — Continuous space**
- Lenia: a 2D cellular automaton with "continuous space-time-state and generalized local rule"; more than 400 species in 18 families reported; patterns are "geometric, metameric, fuzzy, resilient, adaptive, and rule-generic". The paper lists other grids (hexagonal, Penrose, irregular mesh) and higher dimensions as open variants. [2018/2019] — [Chan, arXiv:1812.05433, E](https://arxiv.org/html/1812.05433v3)
- Lenia geometry as a search axis: a 2026 ALIFE paper extends Lenia over flat, spherical, toroidal and hyperbolic substrates and 28 kernel × 16 growth-function families; MAP-Elites over 125,000+ evaluations fills 291 behavioural niches; anisotropic kernels open "wider locomotion basins". [2026] — [ALIFE 2026 proceedings, "Expanding the Mathematical Foundations of Artificial Life", A](https://direct.mit.edu/isal/article/doi/10.1162/ISAL.a.1034/138171/Expanding-the-Mathematical-Foundations-of)
- Swarm Chemistry: heterogeneous self-propelled particles in continuous 2D; each particle perceives only the average position/velocity of others inside its local perception range; a "recipe" lists kinetic parameter sets and counts. Reaction is not predefined but is "the emergence of a new spatiotemporal pattern". [2009; review 2024] — [Sayama, Artificial Life 15(1), A](https://direct.mit.edu/artl/article/15/1/105/2623/Swarm-Chemistry); [Sayama, arXiv:2409.01469, E](https://arxiv.org/html/2409.01469v1)
- JaxLife mixes the two: terrain is a grid of cells (energy, energy gain, action costs, one information bit), agents have continuous (x, y) positions. [2024] — [Lu et al., arXiv:2409.00853, E](https://arxiv.org/html/2409.00853v1)

**Way 5 — Graphs and networks as space**
- Evolutionary graph theory: individuals on vertices, weighted edges give reproductive placement rates; the well-mixed Moran process is the fully connected special case, lattices are nearest-neighbour graphs. Result: "some graphs act as suppressors and others as amplifiers of selection", and some graphs guarantee fixation of any advantageous mutant. [2005] — [Lieberman, Hauert & Nowak, Nature 433, A](https://www.nature.com/articles/nature03204)
- Graph rewriting where the graph itself is the space: "causal graph rewriting" applies local rules asynchronously on directed acyclic graphs whose edges are both computational dependencies and locality constraints, and are themselves rewritten. [2026] — [arXiv:2609.25188, E (abstract-level)](https://arxiv.org/html/2609.25188)
- Stated cost of subgraph-replacement systems (GP2, Wolfram's hypergraph rewriting): "there is often not a unique way of applying the rules at each timestep, and the rules cannot be applied truly in parallel as one subgraph replacement can invalidate other replacements". — [Developmental Graph Cellular Automata, ALIFE proceedings, E](https://eprints.whiterose.ac.uk/id/eprint/203478/1/isal_a_00658.pdf) (the repository page shows a 2026 deposit date; the paper's original proceedings year was not verified)
- Protocells embedded in a triangular planar graph were proposed by Speroni di Fenizio, Dittrich & Banzhaf (2001). — [Ono & Ikegami, arXiv:nlin/0209037, E (citing)](https://arxiv.org/pdf/nlin/0209037)

**Way 6 — Similarity / abstract spaces (distance = mismatch, not position)**
- Shape space (Perelson): receptors and epitopes are points in a low-dimensional space; affinity is a function of their distance; "the space in which ABMs evolve does not always need to correspond to 3-D Euclidean space". — [Bauer et al., agent-based host–pathogen review, PMC2731970, E](https://pmc.ncbi.nlm.nih.gov/articles/PMC2731970); [Timmis et al., "An Overview of Artificial Immune Systems", E](https://kar.kent.ac.uk/14054/1/An_Overview_of_Artificial_Immune_Systems.pdf)
- Stated cost: the choice of shape-space representation and affinity measure "necessarily restricts the topology of the networks that can arise"; simple topologies are easy, and it is "unclear how to select measures which result in complex topologies". [2009] — [Hart et al., Natural Computing, E](https://web.ist.utl.pt/franciscocsantos/MyArticles/Hart-NaturalComputing09.pdf)
- Echo (Holland 1995): genomes are made of the world's limited resources; each agent has visible "tags" and hidden "conditions" that decide combat, trade and mating; a site is a population of agents with resource inflow. — [Hraber, Jones & Forrest, "The Ecology of Echo", E](https://www.cp.eng.chula.ac.th/~prabhas//teaching/ec/ec2000/echo/hraber.pdf); [Dolson & Ofria, Frontiers Ecol. Evol. 2021, E](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.750779/full)
- Tag-matching criteria are themselves a design fork: different affinity metrics differ in geometric constraint and in the variation produced by mutation, and "can influence the rate of adaptive evolution and the quality of evolved solutions". [2023] — [Moreno et al., Genet. Program. Evolvable Mach., A](https://link.springer.com/article/10.1007/s10710-023-09448-0)

**Cross-cutting evidence on spatial structure**
- Spatial structure is not uniformly "good": in Symbulation it led to less mutualism at intermediate vertical-transmission rates. [2018] — [Vostinar & Ofria, Artificial Life 24(4), A](https://direct.mit.edu/artl/article/24/4/229-249/2907)
- With spatial structure, co-evolving parasites raised the replication efficiency and complexity of host strings, because parasites die out in small patches. — [Vostinar et al., "Symbiosis in Digital Evolution", 2021, E](https://par.nsf.gov/servlets/purl/10354952)

### Inferences
- The fork "can a body read its neighbour's matter?" (Tierra yes, Avida no by default) matters as much as the topology: it decides whether parasitism and code theft exist at all.
- A design guideline can offer space as a two-level choice: (a) who can meet whom (well-mixed / lattice / continuous radius / graph / similarity), and (b) whether an entity has a private interior. These are independent in the literature (Avida = lattice + private; Tierra = linear + semi-private; BFF = well-mixed or lattice + fully exposed tapes).
- Similarity space and positional space can coexist (Tierra uses positional distance to bound the template search and pattern distance to decide the match).

### Gaps
- No primary source was read for Network Tierra, for Wolfram's hypergraph "Physics Project" itself, or for Holland's 1995 book; Echo is covered through later descriptions only.
- I found no controlled study comparing all topologies on one system; the closest are the BFF 0D/1D/2D comparison and the Avida grid vs mass-action remark, both partial.
- Whether 3D or hyperbolic space qualitatively changes evolutionary outcomes (not only pattern variety) is not answered by the sources reached.

---

## 2. Time: synchronous, asynchronous, sliced, event-driven, reversible, regional

### Takeaway
Time is a design choice with at least six published forms: a global synchronous tick, stochastic asynchronous updates, per-organism CPU slices, merit-weighted scheduling, event-driven (Gillespie) time, and reversible/partitioned time; the choice changes outcomes (cyclic dynamics exist only under synchrony; a famous cooperation result vanished under asynchrony).

### Cited Findings

**Way 1 — Global synchronous tick**
- A CA's local map applied at every site at once defines the global map; a CA is invertible if every configuration has exactly one predecessor. [1990] — [Toffoli & Margolus, "Invertible cellular automata: a review", Physica D 45, E](https://people.csail.mit.edu/nhm/ica.pdf)
- Cost: "Cyclic dynamics occur only with synchronous updating"; stationary states are the same under both schemes but basins of attraction can differ vastly; correlated update orders produce "more, artificial structure". [1999] — [Schönfisch & de Roos, BioSystems 51, A](https://www.sciencedirect.com/science/article/abs/pii/S0303264799000258)
- Cost: Huberman & Glance (1993) showed that the coexistence patterns of the spatial Prisoner's Dilemma under synchronous updating are absent under asynchronous updating, where the lattice ends all-defector; other studies found no qualitative difference. — [Schönfisch & de Roos, A](https://www.sciencedirect.com/science/article/abs/pii/S0303264799000258); [Fatès, "A guided tour of asynchronous cellular automata", arXiv:1406.0792, E](https://arxiv.org/html/1406.0792v2)

**Way 2 — Stochastic asynchronous update**
- Two main schemes: fully asynchronous (one uniformly random cell per step) and α-asynchronous (each cell updates with probability α, the "synchrony rate"). A further fork is step-driven (global clock picks cells) vs time-driven (each cell has its own clock). [2014] — [Fatès, arXiv:1406.0792, E](https://arxiv.org/html/1406.0792v2)
- Random choice with replacement gives results "least influenced by the updating method". [1999] — [Schönfisch & de Roos, A](https://www.sciencedirect.com/science/article/abs/pii/S0303264799000258)
- Neural CA: in controlled Growing-NCA experiments, asynchronous (random-mask) training passed the quality test in 10/10 runs vs 3/10 for synchronous, yet all ten asynchronous models held the target for 4,096 deterministic steps; "update schedule, state exposure, and task evaluation [are] separate design choices". Random masking both damps mean modes and injects variance. [2026] — [arXiv:2609.36797, E](https://arxiv.org/html/2609.36797)
- Sensorimotor Lenia patterns tolerate asynchronous updating (each cell updated only a fraction of the time) with only a change in speed. [2025] — [Hamon et al., Science Advances, E](https://www.science.org/doi/full/10.1126/sciadv.adp0834)

**Way 3 — Per-organism time slices (Tierra's slicer)**
- "The system doles out small slices of CPU time to each creature in the soup in turn" through a circular "slicer queue"; a newborn enters the queue behind its mother. [1991] — [Ray 1991, E](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf); [Tierra tutorial, E](https://tomray.me/pubs/tutorial/Tutorial.htm)
- "The slice size may be fixed, or a uniform random variate, or dependent on the size of the process." — [Tierra tutorial, E](https://tomray.me/pubs/tutorial/Tutorial.htm)
- Consequence: making slice size proportional to program size selects for larger programs; with size-neutral slices the shortest replicators win. — [raids.org, S](http://raids.org/files/evolut/tera.htm); [JMU course handout on Tierra, S](https://csmgeo.csm.jmu.edu/geollab/complexevolutionarysystems/Documents/Tierra2010.pdf)
- Cost named by Avida's authors: Tierra's block slices cause "effects caused by organisms receiving large blocks of time as their time slice". [1999] — [Ofria PhD thesis, Caltech, E](http://thesis.caltech.edu/3323/01/Ofria_ca_1999.pdf)

**Way 4 — Merit-weighted fine-grained scheduling (Avida)**
- Simplest case: one instruction on each of N virtual CPUs in turn. With unequal speeds, each organism has a unitless "merit"; an organism with twice the merit executes twice as many instructions per time frame. Two schedulers: a "perfectly integrated" one and a probabilistic one (next organism drawn with probability proportional to merit; perfect only on average). [2004] — [Ofria & Wilke, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf)
- The time unit is the "update": the population executes 30·N instructions per update, i.e. on average 30 SIPs per organism; an update is not a generation. [2017] — [Phil. Trans. R. Soc. A, E](https://royalsocietypublishing.org/rsta/article/375/2109/20160350/58820)
- Merit "is not evaluated only at discrete time intervals, but rather updated asynchronously based upon performed tasks". [2007] — [Knoester et al., E](https://cse.msu.edu/~ofria/pubs/2007bKnoesterEtAl.pdf)

**Way 5 — Event-driven time (Gillespie and relatives)**
- Banzhaf & Yamamoto's list of reactor algorithms by granularity: individual random collisions; Gillespie SSA / next-reaction method (reaction probability proportional to propensity); next-subvolume and multicompartment Gillespie for space; tau-leaping; ODE/PDE integration of concentrations. [2015] — [Yamamoto slides, E](http://www.cs.mun.ca/~banzhaf/laryamamoto/talkECSO2015.pdf)
- Gillespie direct method: the waiting time to the next reaction is exponentially distributed with rate equal to the total propensity; one reaction is then chosen in proportion to its propensity. [2019 tutorial] — [Warne, Baker & Simpson, J. R. Soc. Interface, E](https://royalsocietypublishing.org/rsif/article/16/151/20180943/87015/Simulation-and-inference-algorithms-for-stochastic)
- Combinatory Chemistry switched to Gillespie's algorithm "to obtain unbiased samples of the proposed process, instead of the more simplistic algorithm that was used before"; non-terminating computations are handled by spreading their reduction steps over time as single reactions. [2021] — [Kruszewski & Mikolov, Artificial Life 27(3–4), E](https://direct.mit.edu/artl/article/27/3%E2%80%934/277/109957/Emergence-of-Self-Reproducing-Metabolisms-as)

**Way 6 — Reversible time via partitioning (Toffoli, Margolus)**
- Reversible CA "embody discrete analogues of the classical-physics notions of space, time, locality, and microscopic reversibility". [1984] — [Margolus, "Physics-like models of computation", Physica D 10, A](https://www.sciencedirect.com/science/article/pii/0167278984902525)
- Partitioning CA: cells are grouped into disjoint blocks (2×2 in the Margolus neighbourhood); a block rule maps a block state to a block state; the partition alternates between even and odd grids each step. If the block rule is a permutation of block states, the global rule is invertible. [1987] — [Toffoli & Margolus, "Cellular Automata Machines", E](https://people.csail.mit.edu/nhm/cam-book.pdf); [Morita, "Reversible Cellular Automata", Springer encyclopaedia, E](http://link.springer.com/10.1007/978-3-642-27737-5_455-6)
- Enabled: (a) global invertibility follows directly from local invertibility, and (b) information can still travel any distance; partitioning is "particularly useful for constructing systems consisting of moving" particles. The Margolus billiard-ball CA is computationally universal. [1990; 1984] — [Toffoli & Margolus 1990, E](https://people.csail.mit.edu/nhm/ica.pdf); [Morita, E](http://link.springer.com/10.1007/978-3-642-27737-5_455-6)
- Critters rule: a reversible, 0/1-symmetric block rule; applying the same half-step twice and then continuing reverses the dynamics. [2005] — [Marotta, RECEN 7(1), E](https://revistas.unicentro.br/index.php/RECEN/article/download/385/537)

**Way 7 — No global clock / region-dependent time**
- Movable Feast Machine: computation happens in "event windows" (a centre site plus neighbours within Manhattan radius 4, held exclusively for the event); centre sites are chosen in a hardware-dependent, starvation-free manner and "an indefinite number of non-overlapping windows may occur in parallel". Described as "an object-oriented asynchronous cellular automata" built for indefinite scalability and robustness. [2011; 2012] — [Ackley & Cannon, HotOS XIII, E](https://www.usenix.org/legacy/event/hotos11/tech/final_files/Ackley.pdf); [Ackley et al., The Computer Journal, A](https://academic.oup.com/comjnl/article/56/12/1450/456860)
- "Space-time deterministic graph rewriting": sufficient conditions under which asynchronous local rule applications yield well-determined space-time events regardless of order; one example "features time dilation, in the spirit of general relativity". [2024] — [Arrighi, Costes, Dowek & Maignan, arXiv:2404.05838, E (abstract)](https://arxiv.org/html/2404.05838v2)
- In Tierra and Avida, time already differs per entity: slice size or merit sets how many instructions an organism runs per global round (see Ways 3 and 4).

### Inferences
- "Time" splits into three independent forks in the literature: who is updated next (all / random / queue / merit-weighted / next event), how much each gets (equal / size-proportional / earned), and whether a step can be undone (reversible or not).
- Tierra and Avida merge time and energy: the scheduler is the energy law. A guideline that separates them must say so explicitly, since the classics do not.
- Synchrony is the cheapest to implement and reason about but is the option with documented artefacts; any structure found under synchrony should be re-tested under asynchrony (the Huberman–Glance lesson).

### Gaps
- I did not find a published ALife world with true spatially varying clock rates as a deliberate "law" (beyond scheduler merit and the theoretical time-dilation example above). Lenia's own paper only lists asynchronous/heterogeneous updating as future variants.
- The Huberman & Glance 1993 PNAS paper and Nowak & May 1992 were not read directly; they are reported through two reviews.
- No source was found that quantifies the compute cost of each time model side by side.

---

## 3. Limits on signal speed and locality: why they matter for structure

### Takeaway
A finite neighbourhood gives every CA a hard maximum information speed ("speed of light"), and this is what lets bounded, movable structures such as gliders exist and stay separate; where locality is removed (well-mixed soup), a successful replicator spreads in logarithmic rather than linear time.

### Cited Findings
- If c is the distance between a cell and its farthest neighbour, information cannot travel more than c cells per step; a quiescent region stays quiescent except for a boundary of width c. [2009] — [Powley, PhD thesis, York, E](https://www.cs.york.ac.uk/nature/group/theses/EdPowley.pdf)
- In Conway's Life the speed of light is one cell per generation; the glider moves at c/4 (one cell diagonally per four generations) and the lightweight spaceship at c/2. — [Wikipedia, "Speed of light (cellular automaton)", S](https://en.wikipedia.org/wiki/Speed_of_light_(cellular_automaton))
- A proved bound: in Life no spaceship can exceed c/4 diagonally or c/2 orthogonally. [2009] — [N. Johnston, blog proof, S](https://njohnston.ca/2009/10/spaceship-speed-limits-in-life-like-cellular-automata)
- The speed of light can differ by direction, so the light cone may be "a skewed pyramid"; the cells influenced in one step are the point-reflected image of the neighbourhood. [1987] — [Toffoli & Margolus, CAM book, E](https://people.csail.mit.edu/nhm/cam-book.pdf)
- In a block-partitioned CA, blocks exchange no information within a step; propagation between blocks comes only from shifting the partition on alternate steps. — [Marotta 2005, E](https://revistas.unicentro.br/index.php/RECEN/article/download/385/537); [CAM book, E](https://people.csail.mit.edu/nhm/cam-book.pdf)
- Lenia keeps locality in a continuous setting "through convolution with smooth kernels of finite radius followed by a pointwise growth function". [2026 paper describing Lenia] — [arXiv:2612.09488, E](https://arxiv.org/html/2612.09488v1)
- Measured effect of locality on takeover: log n steps well-mixed vs about sqrt(n) epochs on a 2D grid. [2024] — [Agüera y Arcas et al., arXiv:2406.19108, E](https://arxiv.org/html/2406.19108v2)
- Local interaction radius as a particle law: Particle Life forces act only inside an interaction radius, with universal short-range repulsion below a "beta" fraction of it. — [Ollin documentation, "Artificial life", S](https://ollin.art/docs/simulation/artificiallife.html)
- A minimal counter-example in sensing: Primordial Particle Systems need no distance sensing and no global field; particles use only a local neighbour count rule, and still give self-replicating structures. [2016] — [Schmickl et al., Scientific Reports 6:37969, E](https://www.nature.com/articles/srep37969)
- Tierra bounds interaction range too: the distance searched for a complementary template is a configurable variable. — [Tierra documentation, E](https://tomray.me/pubs/doc/index.html)
- Compartments as locality: membranes "support complex behaviours by stopping homogenization" and allow different compositions and processes at different places. [2025] — [Stepney et al., "Towards origins of virtual artificial life: an overview", Phil. Trans. R. Soc. B 380:20240298, E](https://pmc.ncbi.nlm.nih.gov/articles/PMC12489504/)

### Inferences
- Three distinct ways to impose a signal limit appear: a finite neighbourhood per tick (CA), a finite kernel/interaction radius (Lenia, particle systems), and a bounded search distance in address space (Tierra templates). A fourth, compartment walls, limits mixing rather than speed.
- The signal limit is a direct diversity lever: slower spread gives more time for alternatives to arise before a sweep (consistent with Avida's "slightly more diverse" remark and the BFF timing).
- A world with no speed limit (global fields, well-mixed meetings) still works for selection experiments but cannot have separate bodies unless an interior is granted by fiat (as Avida does).

### Gaps
- No primary paper was read that states the general principle "locality is necessary for localized structures" as a theorem; the support is the speed bound plus the empirical systems.
- The Wikipedia and blog sources for glider speeds are secondary; Berlekamp/Conway/Guy "Winning Ways" was not consulted.

---

## 4. Conservation and energy: how worlds impose scarcity

### Takeaway
Scarcity is imposed in at least seven published ways: CPU time as energy, limited memory/space, task-linked depletable resources, exact mass conservation in the update rule, conserved "atoms" in an artificial chemistry, explicit metabolic energy budgets, and thermodynamic consistency (detailed balance). Recent work (2023–2026) is strongly in favour of built-in conservation: it stabilises patterns, removes the need for an external reaper, and correlates with criticality.

### Cited Findings

**Way 1 — CPU time as energy (Tierra)**
- Tierra's metaphor: "CPU time is the 'energy' resource and memory is the 'material' resource"; memory patterns "exploit CPU time for self-replication". — [CMU AI repository note, S](https://www.cs.cmu.edu/afs/cs/project/ai-repository/ai/areas/alife/systems/tierra/0.html)
- Consequence: because creatures compete for CPU time, those with the fewest instructions had the best chance of surviving and reproducing. — [JMU handout, S](https://csmgeo.csm.jmu.edu/geollab/complexevolutionarysystems/Documents/Tierra2010.pdf)

**Way 2 — Earned energy quanta and task rewards (Avida)**
- Energy comes as discrete "single-instruction processing units" (SIPs), each enough for one instruction. Organisms get SIPs in proportion to genome length, and more by performing one- and two-input logic operations on 32-bit strings. [2003] — [Lenski, Ofria, Pennock & Adami, Nature 423, E](https://www.cse.msu.edu/~ofria/pubs/2003LenskiEtAl.pdf)
- Merit multipliers for the nine default tasks: NOT and NAND ×2; ORN and AND ×4; ANDN and OR ×8; NOR and XOR ×16; EQU ×32. [2017] — [Phil. Trans. R. Soc. A, E](https://royalsocietypublishing.org/rsta/article/375/2109/20160350/58820)
- General resource model: a reaction is defined by a computation that triggers it, a resource it consumes, a merit effect, and an optional by-product resource; a resource has an initial quantity (possibly infinite), an inflow rate per update and an outflow fraction. Depletable resources mean "the more organisms trigger a reaction, the less of that resource is available for each", which "allows multiple, diverse subpopulations to coexist stably". By default the nine rewards are non-depletable. [2004] — [Ofria & Wilke, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf)
- Chemostat example: inflow one unit per update and 1% outflow limits accumulation to 100 units. [2012] — [Goldsby et al., PNAS, PMC3427090, E](https://pmc.ncbi.nlm.nih.gov/articles/PMC3427090)
- Cost found by a critical study: Avidians evolved new logic operations only when the rewarded fitness effects were large; with effects of about 0.075 or less none evolved and existing ones were lost; about 0.2 marked a "selection threshold". [2011] — [Nelson & Sanford, Theor. Biol. Med. Model. 8:9, E](https://link.springer.com/article/10.1186/1742-4682-8-9)

**Way 3 — Space/memory as the conserved quantity**
- Tierra: a fixed-size soup; "self-replicating creatures in a fixed-size soup would rapidly fill the soup and lock up the system", hence a reaper. [1991] — [Ray 1991, E](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf)
- Avida: the number of cells is the maximum population; all competition reduces to "indirect competition for space". [2004] — [Ofria & Wilke, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf)

**Way 4 — Exact mass conservation built into the update rule**
- Plain Lenia does not conserve mass, "so that patterns can either dissipate or grow without bound"; its creatures live in only a small subspace of parameters and need advanced search to find. — [arXiv:2612.09488, 2026, E](https://arxiv.org/html/2612.09488v1); [Plantec et al., ALIFE 2023 proceedings, A](https://direct.mit.edu/isal/proceedings/isal2023/35/131/116921)
- Flow-Lenia: the growth field defines a flow along which mass is transported instead of being added; total mass is constant. Enabled: spatially localised patterns across a much larger part of parameter space; update-rule parameters can be stored locally and advected with the mass, so creatures with different rules coexist and mix in one world ("parameter localization"), opening intrinsic evolution. Variants studied: a dissipative version and one with resources creatures must consume. [2023; journal 2025] — [Plantec et al., ALIFE 2023, A](https://direct.mit.edu/isal/proceedings/isal2023/35/131/116921); [Artificial Life 31(2), A](https://direct.mit.edu/artl/article/31/2/228/130572/Flow-Lenia-Emergent-Evolutionary-Dynamics-in-Mass); [arXiv:2506.08569, E](https://arxiv.org/html/2506.08569v1)
- MaCE (Mass-Conserving Evolution): a rule that can be "attached" to existing CAs (Lenia, neural CA, discrete CA) to make them mass-conserving; each cell shares its content among neighbours in proportion to the exponential of an affinity; it "tends to produce interesting behaviours more often, as patterns can no longer explode or die out", with "hints of intrinsic evolution in resource-constrained environments". [2025] — [Papadopoulos & Guichard, ALIFE 2025 proceedings, A](https://direct.mit.edu/isal/proceedings/isal2025/37/18/134074); mechanism described in [arXiv:2611.32844, E](https://arxiv.org/html/2611.32844v1)
- Conservation as an inductive bias: mass-conserving neural-CA reservoirs showed stronger self-organised criticality (2 of 3 conserving seeds passed all six avalanche goodness-of-fit tests vs 0 of 3 baselines), 7.3% higher fitness and 1.27× faster evolution, with equal downstream task performance; conservation was applied to the visible channel only, hidden channels left free. Small sample (3 seeds). [2026] — [arXiv:2606.23115, E](https://arxiv.org/html/2606.23115v2)
- Particle form: in Particle Lenia "mass conservation simply follows from the constant number of particles", whereas grid methods "need to take special measures to accurately redistribute mass between grid cells". [2022, year not shown on page] — [Mordvintsev, Niklasson & Randazzo, "Particle Lenia and the energy-based formulation", E](https://google-research.github.io/self-organising-systems/particle-lenia)
- Weaker variant: a continuous Game of Life with a global conserved finite resource, consumed by growth and released by decay; the pattern mass is conserved only together with the reservoir; the feedback drives the system to "self-organize at the edge of growth". [2026] — [arXiv:2607.27402, E](https://arxiv.org/html/2607.27402v1)
- Discrete precedents: number-conserving CA (sum of cell states invariant); Boccara & Fukś gave necessary and sufficient conditions for 1D rules (two states 1998, any number of states 2002); the Margolus CA is number-conserving in 2D; Hattori & Takesue (1991) characterised additive conserved quantities as "a discrete-time analog of ... energy, momentum and charge". — [Bhattacharjee et al., CA survey, arXiv:1607.02291, E](https://arxiv.org/html/1607.02291v3); [Boccara & Fukś, J. Phys. A 31, A](https://iopscience.iop.org/article/10.1088/0305-4470/31/28/014); [Hattori & Takesue, Physica D, A](https://www.sciencedirect.com/science/article/abs/pii/0167278991901508); [Moreira, Boccara & Goles, arXiv:nlin/0306040, E](https://arxiv.org/pdf/nlin/0306040)
- Lattice gases (HPP, FHP): collision rules chosen to conserve particle number and momentum give the continuity equation and fluid behaviour; the recipe is "enforce the right conserved quantities in the collision rule" and "use a lattice with enough symmetry". Cost: HPP has spurious invariants (momentum along each line and column, a checkerboard invariant). — [Gershenfeld, course text ch. 10, E](https://fab.cba.mit.edu/classes/864.17/text/ca.pdf); [Chopard, lecture slides, E](http://cui.unige.ch/~chopard/FTP/Cours/lga.pdf)

**Way 5 — Conserved building blocks in an artificial chemistry**
- Combinatory Chemistry: reactions are the rewriting rules of combinatory logic (S, K, I), adapted to be conservative; started from a tabula rasa of single combinators, it produces self-reproducing structures that "acquire basic constituents from the environment". Stated benefit: "because of the conservation dynamics, the memory cost of the system remains constant without needing to introduce external perturbations (such as randomly removing elements from the system), while possibly also providing a natural source of selective pressure". [2020; 2021] — [Kruszewski & Mikolov, ALIFE 2020, A](https://direct.mit.edu/isal/article/doi/10.1162/isal_a_00258/98409/Combinatory-Chemistry-Towards-a-Simple-Model-of); [Artificial Life 27(3–4), E](https://direct.mit.edu/artl/article/27/3%E2%80%934/277/109957/Emergence-of-Self-Reproducing-Metabolisms-as)
- Contrast: Fontana & Buss's AlChemy (lambda-calculus collisions in a well-mixed vessel) has no such conservation; later combinator-based variants added "reversible reactions or constraints such as conservation laws analogous to conservation of mass". AlChemy was re-run on modern machines in 2024. — [Mathis et al., "Return to AlChemy", Chaos 34, 2024, A](https://pubs.aip.org/aip/cha/article/34/9/093142/3314760/Self-organization-in-computation-and-chemistry); [arXiv:2408.12137, E](https://arxiv.org/html/2408.12137v2)
- Echo: genomes are literally built from the world's limited resources; an agent reproduces only when its reservoir holds enough to copy its genome. — [Hraber, Jones & Forrest, E](https://www.cp.eng.chula.ac.th/~prabhas//teaching/ec/ec2000/echo/hraber.pdf)
- SCL/autopoiesis lattice chemistry: K + 2S → K + L and L → 2S, so substrate is conserved through production and disintegration. — [Dittrich et al. 2001, E](https://attachments.are.na/19146218/b5bc95c4b9b59a8d1de3663acef80932.pdf?1669383019)

**Way 6 — Explicit metabolic energy budgets**
- Biomaker CA: plant-like agents must grow from a two-cell seed in a "nutrient starved environment". An `EnvConfig` "represents the laws of physics of the given environment": absorption amounts, maximum nutrients, the cost of every agent operation, passive dissipation per step, maximum lifetime. Two nutrient types (earth, air) diffuse from sources; agents dissipate a fixed amount each step and die when short; specialisation changes fail without enough nutrients; giving nutrients "cannot generate energy out of thin air". [2023] — [Randazzo & Mordvintsev, arXiv:2307.09320, A](https://arxiv.org/abs/2307.09320); [project article, E](https://google-research.github.io/self-organising-systems/2023/biomaker-ca)
- JaxLife: each terrain cell has energy and an energy-gain rate, plus a per-action cost; agents gain energy by EAT and spend it on every action; "due to the limited amount of energy, there is selection pressure". Observed cost: population crashes when the primary food source is exhausted, and agents learn to eat almost constantly. [2024] — [Lu et al., arXiv:2409.00853, E](https://arxiv.org/html/2409.00853v1)
- Energy charged for information: a 2D CA in which each cell's controller pays an energy cost proportional to the Shannon entropy of its internal states, with no external fitness function; evolution moved toward low-entropy, stable control, and higher informational variability went with shorter lifespans ("entropy–longevity trade-off"). [2026] — [Eur. Phys. J. Special Topics, A](https://link.springer.com/article/10.1140/epjs/s11734-026-02382-z)

**Way 7 — Thermodynamic / dissipative laws**
- "Thermodynamically reasonable" artificial chemistry: if A + B → C is in the network, so is C → A + B; without an energy source the system must reach detailed balance. In this reversible regime, complex autocatalytic cycles self-organise "with the catalytic effects emerging from the network structure"; blocking first-order cycles gives higher-order cycles with superexponential growth, oscillations and bistability. [2016] — [Virgo, Ikegami & McGregor, Artificial Life 22(2), E](https://direct.mit.edu/artl/article/22/2/138/2827/Complex-Autocatalysis-in-Simple-Chemistries)
- Dissipative adaptation: England proposes "a general thermodynamic mechanism for self-organization via dissipation of absorbed work" in driven many-body systems. [2015] — [England, Nature Nanotechnology 10, A](https://www.nature.com/articles/nnano.2015.250)
- Survey position: a living system is thermodynamically open and dissipative; in physical systems thermodynamic "constraints prevent runaway reproduction and provide a driver of natural selection". [2025] — [Stepney et al., Phil. Trans. R. Soc. B, E](https://royalsocietypublishing.org/rstb/article/380/1936/20240298/235116)
- Flow-Lenia's dissipative variant is motivated by dissipation being one of the four pillars of "lyfe" (Bartlett & Wong 2020). [2025] — [arXiv:2506.08569, E](https://arxiv.org/html/2506.08569v1)
- Energy as the equation of motion: Particle Lenia particles "move against the local gradient of the energy field", E = R − G(U) (repulsion minus growth of the local Lenia field). — [Particle Lenia article, E](https://google-research.github.io/self-organising-systems/particle-lenia); [Ollin documentation, S](https://ollin.art/docs/simulation/artificiallife.html)

### Inferences
- The options form a ladder of strictness: (i) scarcity by scheduling (Tierra, Avida), (ii) scarcity by a separate resource ledger (Avida resources, JaxLife, Biomaker), (iii) conservation in the substrate itself (Flow-Lenia, MaCE, number-conserving CA, Combinatory Chemistry), (iv) full thermodynamic consistency (detailed balance plus an external drive). Each step up removes an external "god" mechanism (reaper, fitness function) but narrows what the designer can tune directly.
- Conservation and death are coupled forks: a world with strict conservation does not need a reaper (Kruszewski & Mikolov say this outright); a world without it does (Tierra).
- A reward table (Avida's task multipliers) is the least "native" energy law: it is where the designer's goal leaks into the physics, and the Nelson & Sanford result shows outcomes depend heavily on the reward sizes chosen.

### Gaps
- ALIEN's particle-energy and radiation model and Polyworld's energy model were searched for but no source was reached; not covered.
- I found no paper titled or framed as "thermodynamic computing view of ALife"; the closest are England 2015 (abstract only), Virgo et al. 2016, and the 2025 Royal Society overview.
- No source reports a conserved momentum-like quantity in a Lenia-family system; only mass.
- The 2026 criticality result rests on three seeds per condition; treat as preliminary.

---

## 5. Attraction/repulsion and binding: forces, templates, bonds, membranes

### Takeaway
Binding has been implemented as (1) a force matrix between particle types, (2) pattern/template complementarity, (3) explicit bond objects with reaction rules, (4) glue strengths with a cooperativity threshold, (5) membranes, either emergent from particles or declared as compartments, and (6) no rule at all, with "reaction" emerging from kinetics. Asymmetry (non-reciprocal attraction) is the cheapest source of sustained motion; membranes are the standard answer to "who gets the benefit of what a cell makes".

### Cited Findings

**Way 1 — Type-pair force matrices (Particle Life and descendants)**
- Particle Life (Ventrella's "Clusters" lineage): one signed attraction/repulsion number per ordered pair of particle kinds, universal short-range repulsion, force active only within an interaction radius. "Asymmetry in the matrix (red chases blue, blue flees red) is what keeps the motion going." A random matrix usually suffices for clusters that chase and glide; it yields membranes, cells, chasers, worms. — [Ollin documentation, S](https://ollin.art/docs/simulation/artificiallife.html); [Field Life paper intro, arXiv:2611.32844, 2026, E](https://arxiv.org/html/2611.32844v1)
- Field Life: keeps the interaction matrix but turns each colour into a concentration field on a grid; ring-kernel convolution measures surroundings, the matrix converts that to an attraction per colour, mass moves toward higher attraction with the MaCE mass-conserving update, plus a crowding term and no growth function. Random matrix and random start usually give gliding bodies, bodies shedding clouds, gliders that split. [2026] — [Zhechev, arXiv:2611.32844, E](https://arxiv.org/html/2611.32844v1)
- Particle Life++ uses neural-network-mediated pairwise interactions. [2026] — [arXiv:2606.17091, E](https://arxiv.org/html/2606.17091v2)
- Related physics: reciprocal interactions give equilibrium assembly of structures; adding non-reciprocal interactions gives non-equilibrium transitions between structures ("multifarious self-organization"). [2022] — [Osat & Golestanian, Nature Nanotechnology, A](https://www.nature.com/articles/s41565-022-01258-2)
- Lenia shows emergent, not programmed, forces: Orbium instances show elastic and sticky collisions and seem to exert weak attraction at range and repulsion when too close. [2018/2019] — [Chan, arXiv:1812.05433, E](https://arxiv.org/html/1812.05433v3)

**Way 2 — Template / key-lock complementarity**
- Tierra "addressing by template": a jump is followed by a pattern of NOP_0/NOP_1 and control goes to the nearest complementary pattern; the ancestor uses groups of four no-ops to mark twelve internal sites. Modelled on molecules that "present a surface" rather than know an address. [1991] — [Ray 1991, E](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf); [raids.org, S](http://raids.org/files/evolut/tera.htm)
- Enabled: template addressing also lets organisms find neighbours to interact with; a mutation in a template changes where control goes "without breaking the instruction set". — [New Scientist feature, S](https://www.newscientist.com/article/1825226-life-and-death-in-a-digital-world-no-one-can-turn-back-the-evolutionary-clock-but-we-can-follow-the-fate-of-a-rich-menagerie-of-artificial-organisms-as-they-evolve-in-a-model-world); [omnipedia, S](https://omnipedia.tech/wiki/artificial-life-platforms)
- Inter-cell messaging in Tierra can also target a cell by complementary template within a set search distance. — [Tierra documentation, E](https://tomray.me/pubs/doc/index.html)
- Design motive: ordinary machine languages are "brittle"; Tierra used 32 operand-free instructions so that most mutations give a valid instruction. — [raids.org, S](http://raids.org/files/evolut/tera.htm)
- Shape-space affinity and Echo tags are the same idea with a tunable threshold (see section 1, Way 6).

**Way 3 — Explicit bonds with local reaction rules**
- Squirm3 (Hutton 2002): "a simple physics and chemistry" supporting DNA-like self-replicating molecules that "emerge spontaneously from a random soup given the right conditions"; implementable as a cellular automaton. [2002] — [Hutton, Artificial Life 8(4), A](https://direct.mit.edu/artl/article/8/4/341-356/2413)
- SCL (Varela, Maturana & Uribe 1974; McMullin & Varela 1997): substrate S, catalyst K, link L on a square lattice; production, disintegration, bonding (each L at most two bonds, so only chains), bond decay, and absorption/emission that make chains permeable to S. — [McMullin, SCL overview, E](https://www.eeng.dcu.ie/~alife/bmcm9702/node2.html); [Dittrich et al. 2001, E](https://attachments.are.na/19146218/b5bc95c4b9b59a8d1de3663acef80932.pdf?1669383019)
- Cost/lesson: the original published description omitted "chain-based bond inhibition" (a free link may not bond to an already doubly bonded link); without it links clump inside the cell and membrane ruptures are not repaired. McMullin recovered it from the original FORTRAN. — [Beer, commentary chapter 2024, E](https://rdbeer.pages.iu.edu/Papers/BeerChapter2024.pdf); [McMullin & Varela, SFI 97-02-012, E (garbled extraction)](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/96/ed/96edeaea-bdb5-44c4-a36c-40d8e6b29c9d/97-02-012.pdf)
- "Subsymbolic" artificial chemistries let bonding properties of new components emerge from their structure, answering the problem that symbolic chemistries "struggle with intrinsically defining new rules" for novel components. [2025] — [Stepney et al. overview, E](https://pmc.ncbi.nlm.nih.gov/articles/PMC12489504/)

**Way 4 — Glue strengths with a threshold (tile assembly)**
- Abstract Tile Assembly Model (Winfree 1998): a tile system is (T, σ, τ); tiles attach one at a time, asynchronously and nondeterministically, if the assembly stays τ-stable. With τ = 2 ("temperature"), a tile with only strength-1 glues binds only when at least two match ("cooperative binding"). The aTAM is computationally universal; seven tile types paint the Sierpinski triangle. — [Doty, "Theory of Algorithmic Self-Assembly", CACM 2012, E](https://cacm.acm.org/research/theory-of-algorithmic-self-assembly); [Patitz, survey 2013, E](http://self-assembly.net/mpatitz/papers/Self-assembly-survey.pdf)
- Cost stated: the aTAM "ignores the possibility of errors"; the kinetic model (kTAM) adds reversible attachment to study and correct errors. — [Patitz 2013, E](http://self-assembly.net/mpatitz/papers/Self-assembly-survey.pdf)

**Way 5a — Membranes that emerge from particles**
- Hutton 2007: a self-reproducing cell in a 2D artificial chemistry; a strip of genetic material produces enzymes, each catalysing one reaction; "the enzymes are kept inside the cell by a loop of membrane, thus ensuring that only the cell that produced them gets their benefit"; simple local reaction rules copy the genome and physically divide the cell. [2007] — [Hutton, Artificial Life 13(1), A](https://pubmed.ncbi.nlm.nih.gov/17204010)
- Ono & Ikegami: particles on lattice sites with any number per site; "membrane structures are not represented by linked particles but by a cluster of particles", giving automatic maintenance, repair of small defects and division by forming a new membrane inside. Protocells arise spontaneously where resources are scarce enough that metabolism is difficult, then survive over a wider range. [2001; 2005] — [Ono, BioSystems 2005, A](https://www.sciencedirect.com/science/article/pii/S030326470500050X); [Ono & Ikegami, ECAL 2001, A](https://dl.acm.org/doi/10.5555/645302.648782)
- McMullin's reading: autopoiesis is roughly "collective autocatalysis plus spatial individuation", where the confining mechanism is itself a product of the network. [2000] — [McMullin, Ann. NY Acad. Sci., A](https://nyaspubs.onlinelibrary.wiley.com/doi/10.1111/j.1749-6632.2000.tb06276.x)
- Movable Feast Machine demonstrations include "simple cell membranes for modularity" and self-healing wire built from movable atoms. [2011] — [Ackley & Cannon, E](https://www.usenix.org/legacy/event/hotos11/tech/final_files/Ackley.pdf)

**Way 5b — Membranes declared as compartments (P systems)**
- Membrane computing (Păun, started 1998): multisets of objects sit in compartments of a nested membrane structure and evolve by rules attached to each compartment, applied "in a maximally parallel, nondeterministic manner"; objects can cross membranes; membranes can change permeability, dissolve and divide. Most classes are Turing-universal; variants with membrane division or creation trade exponential space for time (e.g. Hamiltonian Path in linear time). [2001; 2002] — [Păun, BioSystems 59, A](https://www.sciencedirect.com/science/article/pii/S030326470000143X); [Păun & Rozenberg, Theor. Comput. Sci. 287, A](https://www.sciencedirect.com/science/article/pii/S0304397502001366); [Mutyam & Krithivasan, P systems with membrane creation, A](http://link.springer.com/10.1007/3-540-45132-3_19)
- Tierra's and Avida's memory protection is a declared membrane of this kind (semi-permeable in Tierra, sealed by default in Avida). — [omnipedia, S](https://omnipedia.tech/wiki/artificial-life-platforms); [Ofria & Wilke 2004, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf)
- Compartments allow "hierarchical complexity through tree-structured nesting". [2025] — [Stepney et al. overview, E](https://pmc.ncbi.nlm.nih.gov/articles/PMC12489504/)

**Way 6 — No binding rule: reaction as emergent kinetics, or binding by concatenation**
- Swarm Chemistry: reaction "is not determined by predefined reaction rules" but by new collective patterns; particles cannot tell types apart. Its evolutionary variant transmits recipes on collision under a competition function, giving organisms that chase, consume and split. [2009; 2011; 2024] — [Sayama 2009, A](https://direct.mit.edu/artl/article/15/1/105/2623/Swarm-Chemistry); [Sayama 2011, E](https://bingweb.binghamton.edu/~sayama/papers/IEEE-ALIFE-2011.pdf); [arXiv:2409.01469, E](https://arxiv.org/html/2409.01469v1)
- AlChemy: pick two random lambda expressions, apply one to the other, add the normal form to the vessel. [1994; revived 2024] — [Mathis et al., Chaos 2024, A](https://pubs.aip.org/aip/cha/article/34/9/093142/3314760/Self-organization-in-computation-and-chemistry)
- Implicit reaction rules (outcome derived from molecular structure, e.g. concatenation, cleavage) are the usual route to constructive chemistries with unbounded molecule sets; explicit rule tables fix the set of species in advance. [2001] — [Dittrich et al., E](https://attachments.are.na/19146218/b5bc95c4b9b59a8d1de3663acef80932.pdf?1669383019)
- Structural Cellular Hash Chemistry identifies individuals as connected components of active cells in Moore neighbourhoods and resolves evolution by pairwise competition of patterns; cheaper than the original and non-spatial versions. [2024] — [Sayama, arXiv:2412.12790, A](https://arxiv.org/abs/2412.12790)

### Inferences
- The fork between emergent membranes (Hutton, Ono & Ikegami, SCL) and declared compartments (P systems, Avida cells) is the binding-law version of the "native vs imposed" question: emergent membranes can fail, leak and be repaired, which is itself evolvable; declared ones are free and unbreakable but cannot be a target of evolution.
- The SCL story is a design warning: one small inhibition rule decided whether the headline phenomenon existed at all, and it was missing from the published spec for over twenty years.
- Reciprocity is a law-level switch: symmetric forces admit an energy function and settle; asymmetric ones do not conserve momentum or energy and keep moving. A guideline can present "symmetric + external drive" vs "asymmetric by fiat" as alternative ways to get persistent activity.

### Gaps
- No primary Particle Life source was read (Ventrella's Clusters, Mohr, or Ahmad); the description rests on a 2026 arXiv paper's introduction and third-party documentation.
- Winfree's 1998 thesis was not read; the aTAM is described through Doty 2012 and Patitz 2013.
- Hutton 2007 and 2002 were seen as abstracts only; the exact membrane reaction rules and their computational cost are not documented here.
- No source reached covers bond energies (Lennard-Jones-style) in artificial chemistries, or Cardelli's brane calculi beyond a mention.

---

## 6. Decay, noise and death

### Takeaway
Death and noise are separate laws with several published forms each: death by queue position, by age limit, by overwrite, by starvation, or implicitly through conservation; noise as background bit flips, copy errors, flawed execution, state noise, or update-order randomness. Too much mutation erases information (error threshold) and shifts selection toward robust rather than fast replicators ("survival of the flattest"); some noise is repeatedly reported as a driver of robustness.

### Cited Findings

**Death — distinct implementations**
- Way D1, reaper queue (Tierra): the reaper starts killing when memory fills to a set level (80% in the usual configuration); newborns enter the bottom of a linear queue and the top is killed; a creature moves up one place when an instruction raises an error (unless the one ahead has more errors) and down when it executes certain hard instructions successfully. Killing deallocates memory but leaves the code in the soup. [1991] — [Ray 1991, E](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf); [Ray, SFI 92-08-042, E](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/f3/9c/f39c1307-606e-44d8-961a-c16c5c1cfbef/92-08-042.pdf); [Tierra tutorial, E](https://tomray.me/pubs/tutorial/Tutorial.htm)
- Effect: flawed programs die sooner; death probability generally rises with age; no program is immortal. — [omnipedia, S](https://omnipedia.tech/wiki/artificial-life-platforms); [raids.org, S](http://raids.org/files/evolut/tera.htm)
- Way D2, death by overwrite (Avida): a finished offspring is placed in an adjacent cell "overwriting any previous occupant", which "incentivizes organisms to copy themselves as fast as possible". [2021 review] — [Dolson & Ofria, Frontiers, E](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.750779/full)
- Way D3, age limit (Avida default): an organism dies after executing 20 times as many instructions as its length since birth or last division; the 2004 paper's reason is that without it a population that can no longer replicate may linger. — [third-party code walkthrough citing Avida source and Ofria & Wilke 2004 §3.2, S](https://github.com/depuschm/procedural-generation-guidelines/blob/main/examples/avida/README.md)
- Way D4, starvation and ageing cost (Biomaker CA): fixed dissipation per step; past half the maximum lifetime, linearly increasing extra dissipation; death when nutrients run out; only reproduction resets age. [2023] — [Biomaker CA article, E](https://google-research.github.io/self-organising-systems/2023/biomaker-ca)
- Way D5, spontaneous decay of parts (SCL): links disintegrate back to substrate and bonds decay on their own; the cell persists only by re-synthesis. — [McMullin SCL overview, E](https://www.eeng.dcu.ie/~alife/bmcm9702/node2.html)
- Way D6, no death rule (conservation instead): Combinatory Chemistry keeps memory constant without randomly removing elements. [2021] — [Kruszewski & Mikolov, E](https://direct.mit.edu/artl/article/27/3%E2%80%934/277/109957/Emergence-of-Self-Reproducing-Metabolisms-as)
- Contrast: non-conserving Lenia patterns "dissipate or grow without bound"; with MaCE "patterns can no longer explode or die out". — [arXiv:2612.09488, E](https://arxiv.org/html/2612.09488v1); [MaCE, A](https://direct.mit.edu/isal/proceedings/isal2025/37/18/134074)

**Noise and mutation — distinct implementations**
- Way N1, background "cosmic ray" bit flips in the soup: about 1 bit per 10,000 instructions executed. Way N2, copy errors: about 1 bit per 1,000–2,500 instructions copied. Way N3, flawed execution: virtual CPUs occasionally give off-by-one results or use a neighbouring register. All are random "to prevent periodic effects". (Rates from secondary summaries.) — [raids.org, S](http://raids.org/files/evolut/tera.htm); [omnipedia, S](https://omnipedia.tech/wiki/artificial-life-platforms); [Tierra-on-FPGA paper 1999, E](https://www.esa.informatik.tu-darmstadt.de/assets/publications/materials/1999/1999_fpl_tierra.pdf)
- Avida: each copied instruction has a small probability of mutating; point ("cosmic ray") mutations also exist. — [Dolson & Ofria 2021, E](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.750779/full); [Ofria, Bryson & Wilke 2009, E](https://www.cse.msu.edu/~ofria/pubs/2009AvidaIntro.pdf)
- Way N4, recombination without mutation: sloppy Tierran replicators absorb others' code. — [raids.org, S](http://raids.org/files/evolut/tera.htm)
- Way N5, state noise and update noise in continuous CA: sensorimotor Lenia patterns resist substantial state noise and noisy initial states up to a level beyond which they disintegrate; the final form acts as a strong attractor. [2025] — [Hamon et al., Science Advances, E](https://www.science.org/doi/full/10.1126/sciadv.adp0834)
- A stochastic CA tuned for critical behaviour stays critical "up to a certain degree of noise". [2022] — [Pontes-Filho et al., E](https://web-backend.simula.no/sites/default/files/2023-10/Published_Assessing_Robustness_Criticality_SCA.pdf)

**Limits and roles of noise**
- Error threshold: the quasispecies model predicts, in some fitness landscapes, a maximum mutation rate beyond which the population enters error catastrophe and loses its genetic information; an error threshold needs flat enough regions of the landscape. [2011 analysis of Eigen's model] — [Tejero, Marín & Montero, BMC Evol. Biol. 11:2, E](https://link.springer.com/article/10.1186/1471-2148-11-2)
- Survival of the flattest (Avida): 40 pairs of populations, one of each pair at 4× mutation rate; in 12 pairs the low-mutation genotype replicated more than 1.5× faster; in every such pair, raising the mutation rate flipped competition to the slower but mutationally more robust genotype. [2001] — [Wilke, Wang, Ofria, Lenski & Adami, Nature 412, A](https://www.nature.com/articles/35085569)
- Mechanism in Avida terms: at about one mutation per genome per generation or more, most offspring differ from the parent, so the replication rate of the mutant cloud decides the outcome. — [Ofria, Bryson & Wilke 2009, E](https://www.cse.msu.edu/~ofria/pubs/2009AvidaIntro.pdf)
- Robustness has two routes: flat genotypes had fewer deleterious but more neutral and, unexpectedly, more lethal mutations. [2019] — [Franklin, LaBar & Adami, Artificial Life 25(3), A](https://portal.acm.org/doi/10.1162/artl_a_00296)
- Noise as a constructive force: Boolean networks evolved under noise "almost always develop strong error correcting codes" and modularity; "noise bootstraps this phenomenon", and error-correcting organisms are more evolvable. [2026] — [PRX Life, E](https://journals.aps.org/prxlife/pdf/10.1103/7kcl-jshm)
- Without a mutation rate at all, BFF soups still produce replicators; the paper describes emergence from interaction and self-modification of random programs. [2024] — [arXiv:2406.19108, E](https://arxiv.org/html/2406.19108v2)

### Inferences
- Tierra's reaper mixes three policies in one queue (age, error penalty, competence reward). They can be offered as separate alternatives.
- The death fork is tied to the conservation fork (section 4): overwrite and reaper are needed only where matter is not conserved.
- Mutation rate is not a free "more exploration" dial: above roughly one mutation per genome per generation it changes what is selected (robustness over speed), and past the threshold it destroys heredity. A guideline should treat per-genome rate, not per-site rate, as the controlled quantity.
- Where the noise enters (matter, copy, execution, clock) is a distinct design choice from how much noise there is; the Tierra design used all three deliberately.

### Gaps
- Eigen's 1971 paper was not read; the error threshold is reported through a 2011 analysis. No numeric threshold formula is quoted here.
- Tierra's exact mutation rates come only from secondary summaries and may differ between Tierra versions.
- Avida's default age-limit value (20× genome length) comes from a third-party code walkthrough, not from a source file I opened.
- I found no systematic comparison of death rules on one platform.

---

## 7. Gravity-like global gradients and fields

### Takeaway
Long-range or global structure is supplied in three main published ways: a shared scalar field that agents write and read (stigmergy/pheromone, chemoattractant), a static or regenerating resource landscape, and a potential/energy field computed from all entities whose gradient is the law of motion. Some systems show that life-like structure needs no such field at all.

### Cited Findings

**Way 1 — Deposited trail fields (stigmergy)**
- Jones 2010 Physarum model: particle-like agents with "simple local behaviors based on chemotaxis" spontaneously form dynamic transport networks; parameter maps give spots, labyrinths and reticulated patterns under chemoattraction, and regular spot arrays and stripes under chemorepulsion. [2010] — [Jones, Artificial Life 16(2), repository abstract, A](https://uwe-repository.worktribe.com/output/980579/characteristics-of-pattern-formation-and-evolution-in-approximations-of-physarum-transport-networks)
- Mechanism: each agent samples three points ahead, turns to the strongest reading, steps, deposits; the trail map blurs and fades each step. "No agent reads another agent directly, so this system needs no neighbor search." — [Ollin documentation, S](https://ollin.art/docs/simulation/artificiallife.html)
- Monte Carlo Physarum Machine: 3D deposit lattice, stochastic agent steering, deposits emitted by both agents and input data points. [2022] — [Elek et al., Artificial Life 28(1), E](https://direct.mit.edu/artl/article/28/1/22/108680/Monte-Carlo-Physarum-Machine-Characteristics-of)
- Physical analogue: "field memory" deposited on a surface mediates indirect interaction; colloidal particles leaving trails show tunable states from self-caging to directed motion, colony and line formation. [2023] — [PNAS 120, E](https://www.pnas.org/doi/10.1073/pnas.2213713120)
- JaxLife terrain cells carry an information bit that robots (not agents) can read and write. [2024] — [arXiv:2409.00853, E](https://arxiv.org/html/2409.00853v1)

**Way 2 — Resource and nutrient gradients**
- Biomaker CA: sources ("Immutable" and "Sun" materials) generate nutrients that diffuse through earth and air cells; unreachable cells get none ("an issue of percolation"). [2023] — [Biomaker CA article, E](https://google-research.github.io/self-organising-systems/2023/biomaker-ca)
- Avida resources have global inflow/outflow rates (see section 4); Echo sites receive resources at a set rate. — [Ofria & Wilke 2004, E](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf); [Hraber et al., E](https://www.cp.eng.chula.ac.th/~prabhas//teaching/ec/ec2000/echo/hraber.pdf)
- An SCL-type autopoietic cell was made motile and gradient-climbing by changing membrane link behaviour (Suzuki & Ikegami 2009). — [Shirt-Ediss thesis, arXiv:1606.03620, E (citing)](https://arxiv.org/pdf/1606.03620)
- Generalised chemotaxis: agents that produce or consume a scalar field and move along its gradient toward an optimal field value; this approximates an attraction–repulsion model but includes non-pairwise, many-body terms that give aperiodic patterns. [2021] — [Zampetaki et al., PNAS 118, E](https://www.pnas.org/doi/10.1073/pnas.2111142118)
- Each Neuro-Fluid cell reads local Sobel gradients of the Flow-Lenia field and modulates local growth parameters. [2026] — [arXiv:2612.09488, E](https://arxiv.org/html/2612.09488v1)

**Way 3 — Potential/energy fields as the motion law**
- Particle Lenia: particle positions define the field, and particles move down the gradient of the energy field; a repulsion potential bounds particle concentration. — [Particle Lenia article, E](https://google-research.github.io/self-organising-systems/particle-lenia)
- Flow-Lenia: mass flows along the gradient of the growth (affinity) field. [2023/2025] — [arXiv:2506.08569, E](https://arxiv.org/html/2506.08569v1)
- Field Life: mass of each colour "moves toward higher attraction". [2026] — [arXiv:2611.32844, E](https://arxiv.org/html/2611.32844v1)
- In self-propelled-particle morphogenesis models particles sense a continuous potential field, linking the particle level to reaction–diffusion. — [Schmickl et al. 2016, E](https://www.nature.com/articles/srep37969)

**Counter-position — no field needed**
- Primordial Particle Systems: no global or potential field and no distance sensing, yet self-structuring, self-reproducing, self-sustaining patterns. [2016] — [Schmickl et al., Scientific Reports, E](https://www.nature.com/articles/srep37969); [University of Graz lab page, S](https://alife.uni-graz.at/projects/primordial-particle-systems)

### Inferences
- "Gravity" in these worlds is almost always a locally computed gradient of a field that itself spreads at finite speed (diffusion, kernel radius). True instantaneous action at a distance is rare in the sources reached; it would break the locality law of section 3.
- A trail field doubles as external memory and as cheap neighbour search; the price is a second update law (diffusion and decay rates) that has to be tuned alongside the agent law.
- Field-based many-body interaction and pairwise force matrices are alternatives for the same job, with the field version able to express non-pairwise effects.

### Gaps
- No primary source on stigmergy's origin (Grassé 1959) or the Theraulaz & Bonabeau history was reached; Sugarscape (Epstein & Axtell) returned nothing usable. Both are missing.
- I found no ALife world with an explicit gravity analogue (1/r² long-range attraction on mass) used as a base law; this may exist in work not reached.
- The Jones 2010 paper was seen as an abstract; parameter values are not recorded.

---

## 8. Frameworks and surveys that treat "laws of an artificial world" as a design space

### Takeaway
The clearest explicit design-space frameworks are the artificial-chemistry triple (S, R, A) with its explicit/implicit and constructive/non-constructive axes, MetaChem's modular decomposition of the "A" part, Toffoli & Margolus's programme of physics-like CA, and, since 2024, automated search over world rules (ASAL, quality-diversity over Lenia function families). A 2025 Royal Society overview gives an engineering-style requirements list for virtual life.

### Cited Findings
- (S, R, A): S is the set of possible molecules, R the collision/reaction rules, A the algorithm describing the vessel and how rules are applied. Both S and R can be explicit (enumerated) or implicit (given by a grammar or computed from structure). Explicit rules mean a fixed set of species known in advance; implicit rules allow unbounded molecule sets and are "commonly used for constructive chemistries". The authors note not all approaches fit the frame. [2001] — [Dittrich, Ziegler & Banzhaf, E (mirror PDF)](https://attachments.are.na/19146218/b5bc95c4b9b59a8d1de3663acef80932.pdf?1669383019)
- The review organises the field along three application dimensions: modelling, information processing, optimisation. [2001] — [Artificial Life 7(3) abstract, A](https://direct.mit.edu/artl/article/7/3/225/2373/Artificial-Chemistries-A-Review)
- Constructive vs non-constructive: with N possible species and M present, non-constructive means M ≈ N; constructive means M << N, with new molecules bringing new interactions (examples: Repressilator vs Banzhaf's Matrix Chemistry). [2015] — [Yamamoto slides, E](http://www.cs.mun.ca/~banzhaf/laryamamoto/talkECSO2015.pdf)
- Banzhaf & Yamamoto, "Artificial Chemistries", MIT Press 2015, 571 pages; companion software PyCellChemistry (licence unverified, not opened). — [book site, E](http://www.cs.mun.ca/~banzhaf/AC-home.html); [MIT Press page, A](https://direct.mit.edu/books/monograph/4046/Artificial-Chemistries)
- Topology changes kinetics: the usual dynamics assume a fully mixed stirred tank; "notions of topology can be introduced which change the kinetics substantially". [2004] — [Banzhaf, "Artificial Chemistries — Towards constructive dynamical systems", E](http://www.cs.mun.ca/~banzhaf/papers/selfformation.pdf)
- Critique that motivates a finer design space: in (S, R, A) "all the other aspects of the system are combined in A", covering "spatiality, rule application, environmental conditions, timing, and logging". MetaChem is a graph-based formal language that splits these out, and was used to describe Jordan Algebra AChem and Swarm Chemistry and to combine them through an environmental link. [2020] — [Rainford, Sebald & Stepney, Artificial Life 26(2), E](https://direct.mit.edu/artl/article/26/2/153-195/93250)
- Physics-like CA as a programme: reversible CA as discrete analogues of "space, time, locality, and microscopic reversibility", "a step towards models of computation that are closer to fundamental physics"; the 1990 review relates invertible CA to computer science and mathematical physics. [1984; 1990] — [Margolus, A](https://www.sciencedirect.com/science/article/pii/0167278984902525); [Toffoli & Margolus, A](https://www.sciencedirect.com/science/article/abs/pii/016727899090185R)
- "Laws of physics" as a config object: Biomaker CA's `EnvConfig` is explicitly called "the laws of physics of the given environment". [2023] — [Biomaker CA article, E](https://google-research.github.io/self-organising-systems/2023/biomaker-ca)
- Automated search over worlds: ASAL uses vision-language foundation models for three searches: supervised target, open-endedness (historical novelty in the model's embedding space), and illumination (a diverse set of simulations). It works across Boids, Particle Life, Game of Life, Lenia and neural CA, and reports new Lenia and Boids life forms and CA "open-ended like Conway's Game of Life". Motive: ALife has relied "chiefly on manual design and trial-and-error". Repository github.com/SakanaAI/asal exists; licence unverified. [2024 arXiv; 2025 journal] — [Kumar et al., Artificial Life 31(3), E](https://direct.mit.edu/artl/article/31/3/368/132866/Automating-the-Search-for-Artificial-Life-With); [repository README, E](https://github.com/sakanaai/asal)
- Rule-family search with LLMs: quality-diversity search over extended Lenia function families and geometries; LLM-proposed expressions found a curvature-coupled term outside the standard parametric class; three-track ablation (parametric, LLM-guided, random). [2026] — [ALIFE 2026 proceedings, A](https://direct.mit.edu/isal/article/doi/10.1162/ISAL.a.1034/138171/Expanding-the-Mathematical-Foundations-of)
- Rule space can be fractal: stability of Lenia's Orbium as a function of two parameters gives fractal boundaries at several scales; some variants "fundamentally rely on discretization to survive". [2024] — [ALIFE 2024 proceedings, A](https://direct.mit.edu/isal/proceedings/isal2024/36/14/123491?guestAccessKey=)
- Steering open-endedness across substrates: Multi-Scale Path Divergence validated on Flow-Lenia and transferred to Life-like CA and Particle Life++; calls strict mass conservation "the thermodynamic precondition for ecosystemic dynamics". [2026] — [arXiv:2606.17091, E](https://arxiv.org/html/2606.17091v2)
- Requirements view: the 2025 overview offers an engineering definition of life (requirements, design level, implementation level) and argues that agent-based models with a fixed code-defined space "cannot exhibit OE behaviours"; self-modifying code as in automata chemistries, or reflective processes, would be needed; fitness pressures must themselves be open to change. [2025] — [Stepney et al., Phil. Trans. R. Soc. B 380:20240298, E](https://royalsocietypublishing.org/rstb/article/380/1936/20240298/235116)
- Kinds of open-endedness as a design target: exploratory, expansive, transformational (Taylor 2019, building on Banzhaf et al. 2016); Stepney 2021 requires continual innovation, not only variation. — [Taylor, Artificial Life 25(2), A](https://dl.acm.org/doi/10.1162/artl_a_00290); [Stepney, OEE4 workshop paper, E](http://workshops.alife.org/oee4/papers/stepney-oee4-camera-ready.pdf)
- Swarm systems as a design space: heterogeneous swarms bring a "cardinality leap of design spaces". [2024] — [Sayama, arXiv:2409.01469, E](https://arxiv.org/html/2409.01469v1)
- Comparison table of frameworks by local rules / mass conservation / neural / multi-agent (Life, Lenia, Flow-Lenia, Neural CA, BioSim4, Neuro-Fluid). Single-author preprint; treat the table as that author's classification. [2026] — [arXiv:2612.09488, E](https://arxiv.org/html/2612.09488v1)

**Code repositories mentioned in sources (licences all unverified; no licence file opened)**
- Flow-Lenia JAX implementation: https://github.com/Thomick/FlowLenia (README excerpt seen)
- ASAL: https://github.com/sakanaai/asal (README excerpt seen)
- Field Life: https://github.com/ichko/field-life (README excerpt seen)
- Combinatory Chemistry simulator: https://github.com/germank/combinatory-chemistry (README excerpt seen)
- Avida: https://github.com/devosoft/avida (linked by a third-party walkthrough; not opened)
- PyCellChemistry: via http://www.cs.mun.ca/~banzhaf/AC-home.html (not opened)

### Inferences
- A usable design-space skeleton from these sources: (S) what things exist and whether new kinds can appear; (R) whether interaction is tabulated or derived from structure; (A) split, following MetaChem's critique, into space, time/scheduling, environment/inflow, and observation. Sections 1–7 above fill each slot with alternatives.
- The literature's own trend from 2023 to 2026 is from hand-designed laws to searched laws (ASAL, MAP-Elites, LLM-proposed terms) and from tunable ledgers to conservation built into the substrate.
- "Explicit vs implicit rules" is the artificial-chemistry form of the open-endedness requirement in the 2025 overview: only implicit/constructive laws let the space of possibilities grow from inside.

### Gaps
- Wolfram's rule-space exploration and four classes, and Langton's lambda parameter / "edge of chaos", were searched but no primary source was returned; they are not documented here.
- Banzhaf & Yamamoto's book was not read; only its website and lecture slides.
- I found no single published survey that enumerates "base laws of an artificial world" (space, time, locality, conservation, binding, decay, fields) as one design space; the framing in this file is assembled from separate literatures.
- The phrase "digital physics" in the ALife sense did not surface as an established term in the sources reached; the nearest usages are "physics-like models" (Margolus), "artificial physics", and "laws of physics of the environment" (Biomaker CA).
- Several 2026 items are arXiv preprints (2606.23115, 2606.17091, 2607.27402, 2609.25188, 2609.36797, 2611.32844, 2612.09488); peer-review status was not checked.
