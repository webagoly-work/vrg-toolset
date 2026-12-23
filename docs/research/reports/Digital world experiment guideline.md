# Scarcity, not imitation, builds digital worlds

**The answer first.** The idea can be taken far sideways and only a few levels up. Every single ingredient the project asks for has a published, working form: native "laws" (space, time, locality, conservation, binding, decay, fields), bodies that form, hold, grow, heal and move, copiers that arise from noise, and small circuits that drive behaviour. Composition of blocks into bigger blocks has been shown to about **five to ten levels deep, but only inside a ladder of needs written by a designer** (NAND gates to an 8-bit adder in 250,000 steps) ([Arthur & Polak, SFI working paper](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/25/61/25617f0e-394e-4a2c-9f60-0dedc2557d82/04-12-042.pdf)). Fully self-arising systems have shown **one to two levels** and then stall: AlChemy's stable organisations "cannot be easily combined into higher order entities" ([Mathis et al. 2024](https://arxiv.org/html/2408.12137v2)). No source in the notes reports a digital system that keeps adding levels without limit, and none reports organisms that are built from, or feed on, a real corpus of notes, documents and code; that last part of the project is new ground, not a replication. The realistic target for a small offline browser project is therefore a world with a few cheap conserved laws, a handful of body types, a sandboxed copier soup, and a bred library of mechanisms several levels deep, kept inventing by the user acting as the selector. The guideline below is a sequence of forks; every fork lists several published solutions, what each has been shown to do, what it costs, and which to try first. Most sources were read as abstracts or excerpts, many 2026 items are unreviewed preprints, and no repository licence file was opened; section 11 says exactly what that means.

**How to read the tables.** After each link a letter says how the source was read by the note-takers: **F** = the page was fetched and passages read (never a whole paper); **E** = excerpts of the primary text returned by a search tool; **A** = abstract only; **S** = secondary description; **M** = from memory, page not opened. "Fit" marks the cost for the pet: **P** = cheap enough for a phone browser, **D** = desktop only, **O** = offline pre-computation only (ship the result, not the process). A "~" before the mark means the notes give no browser or cost figure and the mark is this report's estimate. No note measured anything on a phone; **P** means a browser implementation was reported or the rule costs a few operations per cell or agent. "Rank" gives the order to try: 1 = first, 2-4 = fallbacks.

## 1. The premise holds in outline and needs six corrections

The starting frame is sound where it says a program has no physics until limits are imposed. The literature states the same thing in its own words: Tierra calls CPU time the "energy" resource and memory the "material" resource ([CMU note on Tierra](https://www.cs.cmu.edu/afs/cs/project/ai-repository/ai/areas/alife/systems/tierra/0.html), S), reversible cellular automata are described as "discrete analogues of the classical-physics notions of space, time, locality, and microscopic reversibility" ([Margolus 1984](https://www.sciencedirect.com/science/article/pii/0167278984902525), A), and Biomaker CA has a config object explicitly named "the laws of physics of the given environment" ([Biomaker CA](https://google-research.github.io/self-organising-systems/2023/biomaker-ca), E). The notes found no single survey that lists the base laws of an artificial world as one design space; the list used here is assembled from separate literatures, and that is itself a finding.

| Premise as agreed | What the notes say | Correction |
|---|---|---|
| Self-arising complexity has always plateaued. | Mostly confirmed: Ray's own verdict on Tierra is that the ecological community grows in complexity "before entering stasis" and individuals "generally do not increase in complexity" ([Ray](https://tomray.me/pubs/atrjournal), E); Avida stagnates once its tasks are met ([Banzhaf et al. 2016](https://www.cs.mun.ca/~banzhaf/papers/OEE_2016.pdf), E). But one system, Geb, passed the strictest activity test ([Channon 2024](http://www.channon.net/alastair/papers/channon-ArtificialLifeJournal2024a-authorsFinalVersion.pdf), E), and one camp holds that measuring open-endedness inside a fixed model "misses the point" ([Stepney & Hickinbotham 2024](https://direct.mit.edu/artl/article/30/3/390/114972/On-the-Open-Endedness-of-Detecting-Open-Endedness), A). | Say "almost always, by the measures we have", not "always". |
| Designed and bred composition has no such wall. | **The notes disagree.** Designed systems move the wall; they do not remove it. Arthur & Polak's need list is fixed and hard to extend ([ECMS 2012 critique](http://www.scs-europe.net/conf/ecms2012/ecms2012%20accepted%20papers/csm_ECMS_0082.pdf), S); POET-like systems plateau at the limit of the environment parameterisation ([Hughes et al. 2024](https://arxiv.org/abs/2406.04268), E); novelty search converges to coverage of a bounded space ([Wiegand 2024](https://direct.mit.edu/evco/article/32/3/249/116787/Preliminary-Analysis-of-Simple-Novelty-Search), E); in LLM code evolution about 30% of added lines are re-introductions of deleted lines ([arXiv 2605.20086](https://arxiv.org/html/2605.20086), E). | The wall sits wherever the designer's fixed part sits: the need list, the encoding, the judge. The design question is which fixed part limits least. |
| Blocks compose given one substance, a small primitive set and a budget. | Supported, and incomplete. Complex functions appeared only when simpler ones were themselves rewarded: 23 of 50 Avida populations evolved EQU with intermediate rewards, 0 of 50 without ([CIES brief](https://instituteforexoticscience.ca/content/frontier/fr-artificial-life-and-open-ended-evolution.html), S; paper: [Lenski et al. 2003](https://www.cse.msu.edu/~ofria/pubs/2003LenskiEtAl.pdf), E). Evolvability in designed CA replicators needed an explicit way to clear the dead ([Sayama & Nehaniv 2025](https://direct.mit.edu/artl/article/31/1/81/124368/Self-Reproduction-and-Evolution-in-Cellular), F). | Add three conditions: (4) a need or reward at every level, (5) a tax or filter on the cheapest copier, (6) a way for dead structure to release space and matter. |
| Energy and conservation = an imposed budget. | The 2023-2026 trend is away from ledgers and toward conservation built into the update rule: Flow-Lenia, MaCE, Combinatory Chemistry. With conservation, "the memory cost of the system remains constant without needing to introduce external perturbations" ([Kruszewski & Mikolov 2021](https://direct.mit.edu/artl/article/27/3%E2%80%934/277/109957/Emergence-of-Self-Reproducing-Metabolisms-as), E). | Prefer conserved matter to a budget counter where the substrate allows it; a budget counter is the fallback. |
| Entropy = forgetting, a reaper. | A reaper is needed only where matter is not conserved. Tierra needed one because replicators "would rapidly fill the soup and lock up the system" ([Ray 1991](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf), E); conserving systems do not. | Decide conservation first; the death rule follows from it. |
| Digital-only freedoms: free copying, action at a distance by pointers. | Both are documented hazards. Without locality a replicator takes half the soup in about log n steps; on a 2D grid it takes about sqrt(n) epochs ([Agüera y Arcas et al. 2024](https://arxiv.org/html/2406.19108v2), E). A cheap copy primitive produces trivial two-byte replicators that pre-empt interesting ones ([same paper](https://arxiv.org/html/2406.19108), F). | Treat pointers and free copy as things to charge for, not as free features. |

Two smaller points. First, the pair "gravity = a gradient everything descends" matches practice: in the systems read, long-range structure is a locally computed gradient of a field that itself spreads at finite speed, and the notes found no artificial-life world that uses a true 1/r² attraction on mass as a base law. Second, the pair "mass = size, link count, use" has no direct source in the notes; the nearest precedents are conserved mass in Lenia-family fields and software metrics mapped to building size in CodeCity ([Wettel & Lanza 2008](https://dl.acm.org/doi/10.1145/1370175.1370188), E). It is a design choice, not a finding.

The premise's safety rule, that code may be "living" only inside a tiny sandboxed instruction set, is supported and sharpened in section 9. The list of nine primitive mechanisms is reasonable but unvalidated as a set: the notes supply a published instance for each one (section 3) and no study that shows these nine are sufficient or minimal.

## 2. Seven laws, seven forks: scarce and local beats rich and global

Each law below is a fork. The repeated result across the notes is that **locality slows takeover and raises diversity, and conservation makes bodies easy to find**. A world with neither still runs selection experiments but has no separate bodies unless an interior is granted by decree, as Avida does.

### Fork L1. Space: who can meet whom, and does a thing have a private inside?

These are two independent choices. Avida is a lattice with sealed interiors; Tierra is linear memory with readable neighbours; the BFF soup is well-mixed or a lattice with fully exposed tapes.

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Lattice of cells, local neighbourhood | [Ofria & Wilke 2004](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf) E | Spatial separation "puts limits on growth rates and allows for a slightly more diverse population" | Sealed cells mean "Tierra-style parasites cannot form"; all interaction reduces to competition for space | P | 1 |
| Continuous space with finite kernel or radius | [Chan 2018](https://arxiv.org/html/1812.05433v3) E; [Sayama 2024](https://arxiv.org/html/2409.01469v1) F | 400+ Lenia species in 18 families; swarm "recipes" with emergent reactions | Pairwise particle systems need a spatial grid to avoid quadratic cost | P | 1 (the pet's grains already live here) |
| Well-mixed reactor, no geometry | [Dittrich et al. 2001](https://attachments.are.na/19146218/b5bc95c4b9b59a8d1de3663acef80932.pdf?1669383019) E; [BFF 2024](https://arxiv.org/html/2406.19108v2) E | Fast, clean selection; replicators arise | Takeover in about log n steps; no bodies, no neighbourhoods | P | 3 (control arm only) |
| Graph as space | [Lieberman et al. 2005](https://www.nature.com/articles/nature03204) A | "Some graphs act as suppressors and others as amplifiers of selection" | Subgraph rewriting "cannot be applied truly in parallel" ([DGCA paper](https://eprints.whiterose.ac.uk/id/eprint/203478/1/isal_a_00658.pdf), E) | ~P | 2 (natural for notes-and-links matter) |
| Similarity space (tags, shape space) | [Hart et al. 2009](https://web.ist.utl.pt/franciscocsantos/MyArticles/Hart-NaturalComputing09.pdf) E; [Moreno et al. 2023](https://link.springer.com/article/10.1007/s10710-023-09448-0) A | Distance = mismatch; affinity threshold tunable | The affinity measure "necessarily restricts the topology of the networks that can arise"; the tag metric changes adaptive rate | ~P | 2 (for key-and-lock binding) |
| Linear shared memory ("soup") | [Ray 1991](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf) E | Parasites, code theft, residue of dead code | Needs a reaper; read-open neighbours are both engine and risk | P | 4 (inside the sandbox VM only) |

Try the lattice for fields and continuous radius for grains first, because the pet already has both. Keep graph hops and similarity as the space for knowledge items. Spatial structure is not uniformly good: in one symbiosis model it reduced mutualism at intermediate transmission rates ([Vostinar & Ofria 2018](https://direct.mit.edu/artl/article/24/4/229-249/2907), A). The notes found no controlled study comparing all topologies on one system.

### Fork L2. Time: who is updated next, how much each gets, and can a step be undone?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Global synchronous tick | [Toffoli & Margolus 1990](https://people.csail.mit.edu/nhm/ica.pdf) E | Simplest; exact replay | "Cyclic dynamics occur only with synchronous updating"; a famous cooperation pattern vanished under asynchrony ([Schönfisch & de Roos 1999](https://www.sciencedirect.com/science/article/abs/pii/S0303264799000258), A) | P | 2 (baseline; every finding re-tested under row 2) |
| Stochastic asynchronous (random cell, or each cell with probability α) | [Fatès 2014](https://arxiv.org/html/1406.0792v2) E | Results "least influenced by the updating method"; NCA trained this way passed 10/10 runs vs 3/10 synchronous ([arXiv 2609.36797](https://arxiv.org/html/2609.36797), E, unreviewed 2026) | Loses exact periodicity; needs seeded randomness for replay | P | 1 |
| Per-entity time slices | [Tierra tutorial](https://tomray.me/pubs/tutorial/Tutorial.htm) E | Slice size sets what is selected: size-neutral slices favour the shortest replicators ([raids.org](http://raids.org/files/evolut/tera.htm), S) | Block slices cause artefacts ([Ofria thesis 1999](http://thesis.caltech.edu/3323/01/Ofria_ca_1999.pdf), E) | P | 3 |
| Merit-weighted scheduling | [Ofria & Wilke 2004](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf) E | Twice the merit, twice the instructions; time and energy become one law | The reward table leaks the designer's goal into physics | P | 2 (for the copier soup) |
| Event-driven (Gillespie) | [Warne et al. 2019](https://royalsocietypublishing.org/rsif/article/16/151/20180943/87015/Simulation-and-inference-algorithms-for-stochastic) E; [Kruszewski & Mikolov 2021](https://direct.mit.edu/artl/article/27/3%E2%80%934/277/109957/Emergence-of-Self-Reproducing-Metabolisms-as) E | Unbiased sampling of a reaction process | One event at a time; no cost comparison found | ~P | 3 (for chemistry-type sub-labs) |
| Reversible, by block partitioning | [CAM book 1987](https://people.csail.mit.edu/nhm/cam-book.pdf) E; [Morita](http://link.springer.com/10.1007/978-3-642-27737-5_455-6) E | Invertible and number-conserving by construction; universal billiard-ball model | Rigid; particles only | P | 4 (a clean conserving test bed) |
| No global clock, event windows | [Ackley & Cannon 2011](https://www.usenix.org/legacy/event/hotos11/tech/final_files/Ackley.pdf) E | Indefinitely scalable; self-healing wire, membranes | Larger per-event neighbourhood (radius 4) | ~P | 3 |

Synchrony is the cheapest and the only option with documented artefacts, so the rule is: build synchronous, confirm asynchronous. The notes found no artificial-life world that uses region-dependent clock rates as a deliberate law.

### Fork L3. Locality: what is the speed limit?

If c is the distance to a cell's farthest neighbour, information cannot travel more than c cells per step ([Powley 2009](https://www.cs.york.ac.uk/nature/group/theses/EdPowley.pdf), E). That bound is what lets a glider exist as a separate thing.

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Finite neighbourhood per tick | [Powley 2009](https://www.cs.york.ac.uk/nature/group/theses/EdPowley.pdf) E | Hard maximum signal speed; bounded movers | Speed can differ by direction ([CAM book](https://people.csail.mit.edu/nhm/cam-book.pdf), E) | P | 1 |
| Finite kernel or interaction radius | [Ollin docs](https://ollin.art/docs/simulation/artificiallife.html) S | Particle Life forces act only inside a radius with short-range repulsion | Larger radius, more neighbours to sum | P | 1 |
| Bounded search distance in address space | [Tierra docs](https://tomray.me/pubs/doc/index.html) E | Template search limited to a configurable distance | Applies to code soups only | P | 2 |
| Compartment walls (limit mixing, not speed) | [Stepney et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12489504/) E | Membranes "support complex behaviours by stopping homogenization" | Declared walls cannot evolve | P | 2 |
| No sensing range at all, only a neighbour count | [Schmickl et al. 2016](https://www.nature.com/articles/srep37969) E | Self-reproducing structures with no field and no distance sensing | One rule family | P | 3 |

The notes found no theorem stating that locality is necessary for localised structure; the support is the speed bound plus the empirical systems.

### Fork L4. Conservation and energy: how is scarcity imposed?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Conservation in the update rule (mass moves, is never created) | [Flow-Lenia](https://arxiv.org/html/2212.07906) F; [MaCE 2025](https://direct.mit.edu/isal/proceedings/isal2025/37/18/134074) A | Localised patterns "much more common and easier to find"; with MaCE "patterns can no longer explode or die out" | No browser port of Flow-Lenia with parameter embedding was found; mass only, no momentum | ~P small grids | 1 |
| Constant particle count | [Particle Lenia](https://google-research.github.io/self-organising-systems/particle-lenia) F | Conservation "simply follows from the constant number of particles" | All-pairs sums in the reference (200 particles) | P | 1 (the pet's grains already conserve count) |
| Conserved atoms in a chemistry | [Kruszewski & Mikolov](https://arxiv.org/html/2003.07916v2) F | Self-reproducing patterns from single combinators; no reaper needed | S combinators exhausted at about 3M reactions in one run; growers starve the rest | ~P | 2 |
| Separate resource ledger with inflow and outflow | [Ofria & Wilke 2004](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf) E | Depletable resources let "multiple, diverse subpopulations ... coexist stably" | Outcome depends on reward size: below about 0.2 effect size no new functions evolved ([Nelson & Sanford 2011](https://link.springer.com/article/10.1186/1742-4682-8-9), E) | P | 2 |
| Explicit metabolic budget per agent | [Biomaker CA](https://google-research.github.io/self-organising-systems/2023/biomaker-ca) E; [JaxLife](https://arxiv.org/html/2409.00853v1) E | Growth from a two-cell seed in a "nutrient starved environment" | Population crashes when the food source is exhausted (JaxLife) | P | 2 |
| CPU time as energy | [Ray 1991](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf) E | Selection with no fitness function | Favours the shortest programs | P | 2 (inside the VM; equals fuel, section 9) |
| Thermodynamic consistency (every reaction reversible, external drive) | [Virgo et al. 2016](https://direct.mit.edu/artl/article/22/2/138/2827/Complex-Autocatalysis-in-Simple-Chemistries) E | Autocatalytic cycles self-organise from network structure | Narrow tuning room | ~P | 4 |
| Charge for information (cost proportional to state entropy) | [EPJ ST 2026](https://link.springer.com/article/10.1140/epjs/s11734-026-02382-z) A | Evolution toward low-entropy control; an entropy-longevity trade-off | One 2026 paper, abstract only | ~P | 4 |

Try conservation first. One 2026 preprint reports that mass-conserving neural-CA reservoirs showed stronger criticality (2 of 3 seeds against 0 of 3) and 1.27 times faster evolution ([arXiv 2606.23115](https://arxiv.org/html/2606.23115v2), E); it rests on three seeds per condition and is preliminary. A reward table is the least native energy law and the place where the designer's goal enters the physics.

### Fork L5. Attraction and binding: what holds two things together?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Type-pair force matrix | [Ollin docs](https://ollin.art/docs/simulation/artificiallife.html) S; [Field Life 2026](https://arxiv.org/html/2611.32844v1) E | Random matrix usually gives clusters that chase and glide; asymmetry "is what keeps the motion going" | No primary Particle Life source read; asymmetric forces conserve neither momentum nor energy | P | 1 |
| Template / key-and-lock | [Ray 1991](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf) E | A mutated template redirects control without breaking the instruction set | Enables parasites (wanted or not) | P | 2 |
| Explicit bonds with local reaction rules | [McMullin SCL](https://www.eeng.dcu.ie/~alife/bmcm9702/node2.html) E; [Hutton 2002](https://direct.mit.edu/artl/article/8/4/341-356/2413) A | Self-maintaining membrane chains; DNA-like replicating chains | One undocumented inhibition rule decided whether SCL worked at all ([Beer 2024](https://rdbeer.pages.iu.edu/Papers/BeerChapter2024.pdf), E) | P | 2 |
| Glue strengths with a cooperativity threshold | [Doty 2012](https://cacm.acm.org/research/theory-of-algorithmic-self-assembly) E | Universal computation; 7 tile types paint a Sierpinski triangle | The basic model "ignores the possibility of errors" ([Patitz 2013](http://self-assembly.net/mpatitz/papers/Self-assembly-survey.pdf), E) | P | 3 |
| Emergent membrane from particles | [Ono 2005](https://www.sciencedirect.com/science/article/pii/S030326470500050X) A; [Hutton 2007](https://pubmed.ncbi.nlm.nih.gov/17204010) A | Automatic repair of small defects; division; "only the cell that produced them gets their benefit" | Abstracts only; rule tables and cost not documented | ~P | 3 |
| Declared compartment | [Păun 2001](https://www.sciencedirect.com/science/article/pii/S030326470000143X) A | Nested membranes; most classes Turing-universal | Free and unbreakable, so not a target of evolution | P | 1 (as scaffolding) |
| No binding rule; reaction is emergent kinetics | [Sayama 2009](https://direct.mit.edu/artl/article/15/1/105/2623/Swarm-Chemistry) A | Organisms that chase, consume and split | Hard to steer | P | 4 |

Start with the force matrix, which is already on the pet's growth ladder, plus declared compartments as scaffolding. Promote to emergent membranes only when an experiment needs leaks and repair to be evolvable.

### Fork L6. Decay and noise: how do things end, and where does error enter?

Death and noise are separate laws. Tierra's reaper mixes three policies (age, error penalty, competence reward) in one queue; they can be offered apart.

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Death: starvation plus ageing cost | [Biomaker CA](https://google-research.github.io/self-organising-systems/2023/biomaker-ca) E | Turnover with no external judge | Needs an energy law (L4) | P | 1 |
| Death: spontaneous decay of parts, body persists by re-synthesis | [McMullin SCL](https://www.eeng.dcu.ie/~alife/bmcm9702/node2.html) E | Self-maintenance becomes visible and necessary | Fragile to rule omissions | P | 1 |
| Death: none; conservation does the work | [Kruszewski & Mikolov 2021](https://direct.mit.edu/artl/article/27/3%E2%80%934/277/109957/Emergence-of-Self-Reproducing-Metabolisms-as) E | Constant memory with no random removal | Requires L4 row 1-3 | P | 1 |
| Death: structural dissolution on undefined states | [Sayama & Nehaniv 2025](https://direct.mit.edu/artl/article/31/1/81/124368/Self-Reproduction-and-Evolution-in-Cellular) F | Turned a designed loop into one that evolves | Evolved mainly toward smaller size | P | 2 |
| Death: reaper queue at a fill level | [Ray 1991](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf) E | Flawed programs die sooner; no program immortal | An external god mechanism | P | 3 |
| Death: overwrite by a neighbour's offspring | [Dolson & Ofria 2021](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.750779/full) E | Simple | "Incentivizes organisms to copy themselves as fast as possible" | P | 3 |
| Noise: copy errors | [Dolson & Ofria 2021](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.750779/full) E | Heritable variation | Above about one mutation per genome per generation, selection shifts to robust rather than fast replicators ([Wilke et al. 2001](https://www.nature.com/articles/35085569), A) | P | 1 |
| Noise: background bit flips; flawed execution | [raids.org](http://raids.org/files/evolut/tera.htm) S | Tierra used all three entry points on purpose | Rates known from secondary summaries only | P | 2 |
| Noise: update-order randomness; state noise | [Hamon et al. 2025](https://www.science.org/doi/full/10.1126/sciadv.adp0834) E | Robust Lenia agents tolerate both up to a level | Beyond it they disintegrate | P | 2 |
| Noise: none; variation by collision or recombination only | [BFF 2024](https://arxiv.org/html/2406.19108v2) E; [Sayama & Nehaniv 2025](https://direct.mit.edu/artl/article/31/1/81/124368/Self-Reproduction-and-Evolution-in-Cellular) F | Replicators and evolution without a mutation operator | Slower | P | 3 |

The controlled quantity is the per-genome error rate, not the per-site rate. The error threshold bounds length times per-symbol error to about 1 ([Takeuchi et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5686403), E): with a 1% error a sequence of about 100 symbols is the most that can be maintained ([Szilágyi et al. 2017](https://www.mdpi.com/2075-1729/7/4/48), E). Noise also builds: Boolean networks evolved under noise "almost always develop strong error correcting codes" ([PRX Life 2026](https://journals.aps.org/prxlife/pdf/10.1103/7kcl-jshm), E). The notes found no systematic comparison of death rules on one platform.

### Fork L7. Global fields: what plays the part of gravity?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Deposited trail field (deposit, diffuse, decay, follow) | [Jones 2010](https://uwe-repository.worktribe.com/output/980579/characteristics-of-pattern-formation-and-evolution-in-approximations-of-physarum-transport-networks) A; [Ollin docs](https://ollin.art/docs/simulation/artificiallife.html) S | Transport networks that form and heal; "this system needs no neighbor search" | A second law to tune (diffusion and decay rates); mechanism details from secondary pages | P | 1 |
| Resource or nutrient gradient from sources | [Biomaker CA](https://google-research.github.io/self-organising-systems/2023/biomaker-ca) E | Food that must be reached; percolation limits | Designer places the sources | P | 1 |
| Potential field as the motion law | [Particle Lenia](https://google-research.github.io/self-organising-systems/particle-lenia) F | Each particle descends its own energy; rotors and gliders | Each minimises its own objective, which differs from global energy minimisation | P | 2 |
| Generalised chemotaxis toward an optimal field value | [Zampetaki et al. 2021](https://www.pnas.org/doi/10.1073/pnas.2111142118) E | Many-body, non-pairwise effects; aperiodic patterns | Less explored | ~P | 3 |
| No field | [Schmickl et al. 2016](https://www.nature.com/articles/srep37969) E | Life-like structure from a local count rule alone | One rule family | P | 3 (control arm) |

A trail field doubles as external memory and as free neighbour search, which is why it ranks first on a phone. The pet's planned fields grid (Gray-Scott, Swift-Hohenberg, Keller-Segel) already supplies rows 1 and 2.

## 3. One shared substance, and nine primitives that each have a published form

### Fork S1. What is the one substance every mechanism reads and writes?

The whole-cell modelling record supports "many sub-models, different mathematics, one shared state": the first whole-cell model joined 28 sub-models, each with its own mathematics, over one cell state ([Karr Lab](https://karr-lab.org/research), A; [Karr et al. 2012](https://www.cell.com/cell/fulltext/S0092-8674(12)00776-3), A).

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Entities with data components; mechanisms are systems that select by component signature | [Raffaillac & Huot 2019](https://dl.acm.org/doi/10.1145/3331150) E | A new mechanism composes with old objects without changing them | An engineering pattern, not an evolution result | P | 1 (matches the pet's "matter" record of qualities) |
| Shared tuple space with pattern-matched read, take, write | [Gelernter 1985](https://dl.acm.org/doi/10.1145/2363.2433) E | A tuple "is equally accessible to all processes ... but is bound to none"; tuples may contain code | No locality unless membranes are added | P | 1 |
| Multiset with reaction rules, rules themselves molecules | [Banâtre et al. 2006](https://www.cambridge.org/core/journals/mathematical-structures-in-computer-science/article/abs/generalised-multisets-for-chemical-programming/1DA5F4D3BA88B6746C1836BA223EB633) E | "Rules that are themselves data" in formal form | Unbounded rule sets are hard to bound | ~P | 2 |
| Blackboard split into levels, with a focus-of-control scheduler | [Erman et al. 1980](https://mas.cs.umass.edu/Documents/Erman_Hearsay80.pdf) E | Independent knowledge sources cooperate through written hypotheses; limited processing goes "first to the most promising" action | Designed levels | P | 2 |
| Field grid with rule parameters carried by the matter | [Flow-Lenia](https://arxiv.org/html/2212.07906) F | Several species with different rules in one world; in-world mutation | Large runs used 1024x1024 grids and 200k steps | ~P small / D large | 2 |
| Byte tape that is both code and data | [BFF 2024](https://arxiv.org/html/2406.19108) F | Replicators from noise with no fitness function | Touches nothing outside the tape | P | 3 (inside the sandbox) |

The artificial-chemistry frame (S, R, A) gives the vocabulary: S is the set of possible things, R the interaction rules, A the vessel and how rules are applied, and both S and R can be explicit (enumerated) or implicit (computed from structure) ([Dittrich et al. 2001](https://attachments.are.na/19146218/b5bc95c4b9b59a8d1de3663acef80932.pdf?1669383019), E). Explicit rules mean a fixed set of species known in advance; implicit rules allow new kinds. A later critique notes that A lumps together "spatiality, rule application, environmental conditions, timing, and logging" and splits them out ([Rainford et al. 2020](https://direct.mit.edu/artl/article/26/2/153-195/93250), E). That split is exactly forks L1 to L7.

### Fork S2. Is each role done by the physics or by the organism?

Every system places moving, building, parsing and duplicating somewhere between "in the physics" and "in the organism". The fewer roles the organism must implement, the shorter the replicator and the easier it arises, at the price of trivial replicators and little to evolve.

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Physics copies whole things (one copy instruction; a CA rule) | [Redcode guide](https://corewars.org/docs/guide.html) E; [Sayama & Nehaniv 2025](https://direct.mit.edu/artl/article/31/1/81/124368/Self-Reproduction-and-Evolution-in-Cellular) F | One-instruction replicator; 86-cell loop replicating in 151 steps ([Reggia et al. 1993](https://cdn.aaai.org/ISMB/1993/ISMB93-039.pdf), E) | Nothing left to evolve; two-byte replicators pre-empt the rest | P | 3 |
| Physics offers a one-symbol copy; the organism supplies the loop | [BFF 2024](https://arxiv.org/html/2406.19108) F; [Avida-ED reference](https://avida-ed.github.io/Avida-ED3/cpu_tour.html) E | Emergent or seeded replicators with a body to mutate | The instruction set decides how dense replicators are in program space | P | 1 |
| One thing copies another that binds to it | [Hickinbotham et al. 2021](https://royalsocietypublishing.org/doi/10.1098/rsos.210441) E | Implicit fitness; parasites at once; in space, 8 of 20 runs survived 2,000,000 steps | 12 of 20 went extinct | ~P | 2 |
| A description is decoded by a constructor and copied separately | [Clark et al. 2017](https://royalsocietypublishing.org/rsif/article/14/130/20161033/35710/Semantic-closure-demonstrated-by-the-evolution-of) E | In 39 of 500 runs a mutated but viable constructor took over; copier and expressor both evolved | The same design collapses to a self-copier in Tierra and Avida | ~P | 2 (later stage) |
| No copying; collective production closes on itself | [Mathis et al. 2024](https://arxiv.org/html/2408.12137v2) F | Self-maintaining sets of tens to hundreds of expressions | They do not combine upward | ~P | 2 |

### The nine primitives, each matched to a published instance

No source tests the premise's nine primitives as a set. Each one, however, has a small published form that the experiment can adopt.

| Primitive | Smallest published form in the notes | Source | Fit |
|---|---|---|---|
| Oscillator | One inhibitory and two excitatory neurons, "necessary and sufficient for motor rhythms across all six legs" in simulation | [Nature 2026](https://www.nature.com/articles/s41586-026-11195-y) A | P |
| Gradient-climber | Sensor wired straight to motor; or an agent that samples three points ahead and turns to the strongest | [Braitenberg 1984](https://mitpress.mit.edu/9780262521123/vehicles/) M; [Ollin docs](https://ollin.art/docs/simulation/artificiallife.html) S | P |
| Gate | NAND as the sole primitive of a growing circuit library; fully discrete learned logic-gate cells | [Arthur's note](https://sites.santafe.edu/~wbarthur/Papers/AP_expt_explanation.pdf) E; [DiffLogic CA](https://google-research.github.io/self-organising-systems/difflogic-ca/) F | P run / O train |
| Memory | A trail that fades; recurrent dynamics with fixed weights; private cell channels that hold a "gene" | [Jones 2010](https://uwe-repository.worktribe.com/output/980579/characteristics-of-pattern-formation-and-evolution-in-approximations-of-physarum-transport-networks) A; [Slocum et al. 2000](https://rdbeer.pages.iu.edu/Papers/Slocum2000.pdf) A; [EngramNCA 2025](https://arxiv.org/html/2504.11855) A | P |
| Copier with error | Copy one symbol and advance both heads | [Avida-ED reference](https://avida-ed.github.io/Avida-ED3/cpu_tour.html) E | P |
| Membrane | A cluster of particles that repairs small defects; or a declared compartment | [Ono 2005](https://www.sciencedirect.com/science/article/pii/S030326470500050X) A; [Păun 2000](https://www.sciencedirect.com/science/article/pii/S0022000099916938) E | ~P |
| Transporter | Rules that pass an object through a membrane; chain links permeable to substrate | [Păun 2000](https://www.sciencedirect.com/science/article/pii/S0022000099916938) E; [McMullin SCL](https://www.eeng.dcu.ie/~alife/bmcm9702/node2.html) E | P |
| Builder | A construction arm that writes cell states from a tape; rewriting rules that add modules | [Sipper 1998](https://fab.cba.mit.edu/classes/865.18/replication/Sipper.pdf) E; [L-systems 2019](https://doi.org/10.1093/insilicoplants/diz009) A | P for grammars / D for arm constructors |
| Parser | A fixed interpreter; the bound partner string; or an interpreter itself encoded in the genome | [Clark et al. 2017](https://royalsocietypublishing.org/rsif/article/14/130/20161033/35710/Semantic-closure-demonstrated-by-the-evolution-of) E | P for a fixed interpreter |

## 4. Bodies: five questions, and no single substrate answers all five best

For each body question the notes list three or more different mechanisms. The questions are linked: with conserved matter a body grows only by taking matter from somewhere, which is what creates feeding and competition; non-conserving substrates need an explicit resource or overcrowding rule to get the same ecology.

### Fork B1. How does a body form?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Spots from a perturbed reaction-diffusion medium | [Pearson 1993](https://www.science.org/doi/10.1126/science.261.5118.189) A | Spots "grow until they reach a critical size, at which time they divide in two"; overcrowded spots decay | No heredity: feed and kill rates are global. The live region is "a thin, curved band" ([evoluteur page](https://evoluteur.github.io/reaction-diffusion), S) | P (512x512 live in WebGL reported) | 1 |
| Clustering of self-propelled particles under one turning law | [Schmickl et al. 2016](https://www.nature.com/articles/srep37969) F | Cells of about 48 particles and spores of about 18 at 0.08 particles per unit; about 50 cells after 100,000 steps | Turning formula confirmed only on a secondary page | P (about 5,000 particles, the pet's grain range) | 1 |
| Sorting by an asymmetric attraction matrix | [Ventrella](https://www.ventrella.com/Clusters/intro.html) F | Clusters, chains, layered cells, moving groups | No peer-reviewed analysis of Particle Life found | P | 1 |
| Soliton condensing under a kernel-and-growth rule | [Chan 2018](https://arxiv.org/abs/1812.05433) A; [Flow-Lenia](https://arxiv.org/html/2212.07906) F | Hundreds of creatures; with conservation, found by "random and manual search" | Plain Lenia creatures live in a small parameter subspace | P for plain Lenia (WebGL2 port reported, [README](https://github.com/AtsuyaTsuchida/lenia-webgl), S) | 2 |
| Learned growth program from one seed cell | [Growing NCA 2020](https://distill.pub/2020/growing-ca/) F | About 8,000 parameters grow, hold and regrow a target | Target must be given; training needs autodiff | P run / O train | 2 |
| Chemotactic aggregation | [Keller & Segel 1970](https://www.sciencedirect.com/science/article/pii/0022519370900925) A | Aggregation from a uniform population | Mass-conserving versions coarsen toward one body ([Phys. Rev. E 2025](https://journals.aps.org/pre/abstract/10.1103/c9px-mdhs), A) | P | 3 |
| Programmed self-assembly: gradients, gene network, division | [Doursat et al. 2012](https://link.springer.com/chapter/10.1007/978-3-642-33902-8_11) A | One shared genotype makes the form "modular, programmable and reproducible" | Body plan is authored | ~P | 3 |

### Fork B2. How does it hold together?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Conserved mass flowing toward high affinity | [Flow-Lenia](https://arxiv.org/html/2212.07906) F | Bodies neither explode nor vanish | 255 µs per step at 128x128 with 10 kernels on a Tesla T4; no browser port found | ~P small | 1 |
| Each particle descends its own energy (ring attraction, short-range repulsion) | [Particle Lenia](https://google-research.github.io/self-organising-systems/particle-lenia) F | Stable rotors and gliders from 200 particles | All-pairs sums | P | 1 |
| Self-reinforcing trail | [Jenson](https://cargocollective.com/sagejenson/physarum) S | Networks that persist and remodel | Secondary description | P | 1 |
| Bistability plus front pinning | [Dawes 2010](https://arxiv.org/html/1008.3789v1) F | Explains why a patch stays a patch | Parameter window | P | 2 |
| Learned attractor with an alive mask | [Growing NCA 2020](https://distill.pub/2020/growing-ca/) F | Persistence when trained with a sample pool | Grow-only models drift: 8 of 10 off target by 4,096 steps ([arXiv 2609.36797](https://arxiv.org/html/2609.36797), A, unreviewed) | P run / O train | 2 |
| Recipe sharing between neighbours | [Sayama 2024](https://arxiv.org/html/2409.01469v1) F | Heterogeneous swarms that stay coherent | Boids-type neighbour search | P | 3 |

### Fork B3. How does it grow?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Absorb free matter above a density threshold | [Schmickl et al. 2016](https://www.nature.com/articles/srep37969) F | Spores grow into cells; replication above 0.054 particles per unit; cells stay at 35-41 particles at lower density | The only growth rule in the notes with a quantified condition | P | 1 |
| Nutrient economy: absorb, pay for new cells | [Biomaker CA](https://arxiv.org/html/2307.09320) F | Plant-like agents with roots, leaves, flowers | Three small models per agent | ~P small | 1 |
| Grow to critical size, divide; overcrowding kills | [Pearson 1993](https://www.science.org/doi/10.1126/science.261.5118.189) A | Birth, growth, division, density-dependent death in one PDE | No heredity | P | 1 |
| Rewriting rules add modules | [L-systems 2019](https://doi.org/10.1093/insilicoplants/diz009) A | Branching structures with inner processes | Authored grammar | P | 2 |
| Domain growth selects the pattern | [Crampin et al. 1999](http://link.springer.com/10.1006/bulm.1999.0131) A | Frequency doubling; more robust pattern formation | 1D analysis | P | 3 |
| Territory capture by competition | [Petri Dish NCA](https://pub.sakana.ai/pdnca) A | Competing learned species | Needs autodiff at run time | D | 4 |

### Fork B4. How does it heal?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Structural: network redundancy re-routes | [Jones 2010](https://uwe-repository.worktribe.com/output/980579/characteristics-of-pattern-formation-and-evolution-in-approximations-of-physarum-transport-networks) A | Paths bifurcate "to maintain network connectivity" | Abstract only | P | 1 |
| Selected for: keep only bodies that pass robustness tests | [Hamon et al. 2025](https://www.science.org/doi/10.1126/sciadv.adp0834) F | Robustness of 0.95 or more under obstacles, noise, asynchrony | Search used curriculum, diversity search and gradient descent | P run / O search | 2 |
| Trained in: damage during training widens the basin | [Growing NCA 2020](https://distill.pub/2020/growing-ca/) F | Regrowth after erasure | A 2026 analysis reads repair as "a return toward a pre-damage recurrent state" ([Entropy 2026](https://www.mdpi.com/1099-4300/28/8/893), A) | P run / O train | 2 |
| Stored target pattern that tissue reads | [Levin 2023](https://link.springer.com/article/10.1007/s10071-023-01780-3) F; [IEEE 2025](https://ieeexplore.ieee.org/document/11018651) A | "Long-term stable, yet labile (rewritable)" pattern memory; digital version repatterns after development | The framework is interpretive and contested; critiques not surveyed | ~P | 2 (fits the pet's hidden skeleton) |
| Re-differentiation and local recipe transmission | [Sayama 2024](https://arxiv.org/html/2409.01469v1) F | Self-repair after perturbation | Swarm cost | P | 3 |
| Discrete circuit that tolerates dead cells | [DiffLogic CA](https://google-research.github.io/self-organising-systems/difflogic-ca/) F | Checkerboard kept under permanent damage, repaired when cells return | Training "required extensive hyper-parameter tuning" | P run / O train | 4 |

One result argues for putting error-correction into the parts before adding evolution on top: evolving competent cells "proceeds much more rapidly" than evolving the target pattern directly ([Hartl, Risi & Levin 2024](https://www.mdpi.com/1099-4300/26/7/532), A).

### Fork B5. How does it move?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Interaction asymmetry: one type chases, the other flees | [GeoPatternLab](https://geopatternlab.com/tools/particle-life) S; [Marchetti 2024](https://boulderschool.yale.edu/sites/default/files/files/BSS2024/Boulder_2024_Lecture_Notes_Marchetti1.pdf) A | Sustained motion with no controller | Secondary source for the rule | P | 1 |
| Self-propulsion with neighbour alignment | [Vicsek et al. 1995](https://journals.aps.org/prl/abstract/10.1103/PhysRevLett.75.1226) A | Phase transition to collective motion | No body | P | 1 |
| Body asymmetry: a soliton that travels | [Glider Equation 2025](https://arxiv.org/abs/2508.04167) A | Gliders found by gradient descent on an analytic condition | "Many optimized patterns result in transient gliders that eventually destabilize" | P run / O search | 2 |
| Greedy local energy descent | [Particle Lenia](https://google-research.github.io/self-organising-systems/particle-lenia) F | Rotors and gliders | Found by hand | P | 2 |
| Controller on a body (section 6) | [Microcosmos 2026](https://alife.institute/en/blog/microcosmos-release) F | Evolved swimming and foraging filaments; linear cost to 500,000 particles | Birth, death and self-assembly are future work | D | 3 |
| External steering by small local perturbations | [CARL 2026](https://arxiv.org/html/2608.26116v2) A | A human guides solitons through mazes | Needs a trained agent; unreviewed | O train | 4 |

### Fork B6. How do several species share one world?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Parameters carried by particles or types | [Particle Lenia](https://google-research.github.io/self-organising-systems/particle-lenia) F; [Sayama 2024](https://arxiv.org/html/2409.01469v1) F | With a fixed particle count, "all the evolutionary dynamics are purely informational" | Example run used 10,000 particles | P | 1 |
| Parameters carried by matter, with a mixing rule and mutation | [Flow-Lenia](https://arxiv.org/html/2212.07906) F | 144 species on one grid; "feeding", colony-like clusters ([arXiv 2505.15998](https://arxiv.org/html/2505.15998v4), F) | Ecosystem runs are batch jobs; six mixing rules compared, none settled | D | 2 |
| One small network per agent or cell, inherited with mutation | [Self-replicating NCA 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13705881) A | Self-maintaining in 20 of 24 long runs | Raising phenotypic diversity collapsed genotypic diversity and vice versa | D | 3 |
| Networks learning online against each other | [Digital Ecosystems 2026](https://pub.sakana.ai/digital-ecosystem/paper/paper.pdf) A | Runs "entirely in the browser via TensorFlow.js and WebGL" | Needs a library and run-time autodiff, which a dependency-free single file does not have | D | 4 |

## 5. Copiers and builders: discovery and takeover are two different events

### Fork C1. Seed a replicator, or wait for one?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Seed a hand-written ancestor | [Ray 1991](http://tomray.me/pubs/alife2/Ray1991AnApproachToTheSynthesisOfLife.pdf) E; [Lenski et al. 2003](https://www.cse.msu.edu/~ofria/pubs/2003LenskiEtAl.pdf) E | Parasites, immunity, hyperparasites within millions of instructions; a 50-instruction ancestor evolved all nine logic tasks | Individuals do not grow more complex without rewards | P | 1 |
| Sample from a biased byte distribution, then seed what is found | [Knierim et al. 2026](https://arxiv.org/html/2607.01483v1) F; [Adami 2015](https://link.springer.com/article/10.1007/s11084-015-9439-0) E | A replicator after 4.5x10^5 sampled programs, "a factor of 10 times more efficient" than running the soup; in Avida, biasing raised hits from 58 to 14,400 per 10^9 | The 2026 paper is an unreviewed preprint | O (search once, ship the seed) | 1 |
| Let a random soup find one by pairwise interaction | [BFF 2024](https://arxiv.org/html/2406.19108) F | 40% of 1,000 runs showed takeover within 16k epochs, with 2^17 tapes of 64 bytes | Small soups are much worse: at 8,192 tapes takeover was about 7 times rarer per interaction ([independent port](https://shawnskelly.com/projects/littlepond), E, personal page) | D | 3 |
| Reaper that keeps injecting random code | [New Scientist 1996 on Amoeba](https://www.newscientist.com/article/1839581-science-life-crawls-out-of-the-digital-soup) S | Replicators with no seed after about 500 reaper activations | Numbers from a news report | ~P | 3 |
| Search rule space for a physics where replicators arise | [Artificial Life 2025](https://direct.mit.edu/artl/article/31/1/96/124149) E | The "Outlier" rule yields replicators from sparse random starts | "Nothing more complex than the Outlier has been observed" | O | 4 |

**Where the notes conflict.** The 2024 paper was widely read as showing that pairwise interaction creates replicators. The same group's 2026 follow-up says capping the merging of code "does not actually prevent the emergence of self-replicators, but rather prevents them from taking over the soup" ([Knierim et al. 2026](https://arxiv.org/html/2607.01483v1), F). So interaction governs spread, and the instruction set and byte statistics govern discovery. One of the six note files knew this follow-up only through a single aggregator; another fetched the paper. The "10 times" figure was read in the paper; a "25 times" best case appears only in secondary summaries. A language without a cheap copy shows the opposite outcome: in a one-instruction (SUBLEQ) soup, where the shortest hand-written replicator is 60 bytes, none arose ([BFF 2024](https://arxiv.org/html/2406.19108), F).

### Fork C2. What stops the cheapest copier or the parasite from ending the experiment?

Parasitism is the first thing every copier soup invents. It is either the engine of complexity or the cause of extinction, and spatial structure decides which.

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Space: parasites die out in patches | [Boerlijst & Hogeweg 1991](https://tbb.bio.uu.nl/pdf/Boerlijst.pd91-48.pdf) E | Spiral waves make hypercycles "resistant to a large class of parasites" | The continuous (PDE) version is prone to parasites | P | 1 |
| Conservation: copying must consume matter | [Kruszewski & Mikolov](https://arxiv.org/html/2003.07916v2) F | Structures compete for a finite pool | Fast growers starve simple self-maintainers | ~P | 1 |
| Forbid plain copying by a syntactic filter | [Mathis et al. 2024](https://arxiv.org/html/2408.12137v2) F | A four-expression closed organisation within a few hundred collisions | An external filter | ~P | 2 |
| Accept parasites and let hosts co-evolve | [Vostinar et al. 2021](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.739047/full) E | Hosts with parasites reached "dramatically more complex" phenotypes | Extinction risk in small or mixed worlds | P | 2 |
| Seal the interior | [Ofria & Wilke 2004](https://www.cse.msu.edu/~ofria/pubs/2004OfriaEtAl.pdf) E | No parasites at all | Removes an engine of novelty | P | 3 |

Here too the notes hold a disagreement across time. The 1990s account says copy functions dominate unless forbidden; the 2024 re-run found that without any filter "copy functions are unlikely to dominate the system in general" ([Mathis et al. 2024](https://arxiv.org/html/2408.12137v2), F). The exact frequencies were not captured in the excerpts.

### Fork C3. What kind of builder?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Loop: the circulating signal is both instruction and genome; the builder is in the rule | [Reggia et al. 1993](https://cdn.aaai.org/ISMB/1993/ISMB93-039.pdf) E; [Sayama & Nehaniv 2025](https://direct.mit.edu/artl/article/31/1/81/124368/Self-Reproduction-and-Evolution-in-Cellular) F | 86 cells and 8 states; evoloops then evolve by collision alone | 207 hand-tuned rules; evolves toward small | P | 1 |
| Grammar or genome-specified growth | [L-systems 2019](https://doi.org/10.1093/insilicoplants/diz009) A | Programmed bodies | Authored | P | 1 |
| Genome decoded into enzymes inside a membrane | [Hutton 2007](https://direct.mit.edu/artl/article/13/1/11/2549/Evolvable-Self-Reproducing-Cells-in-a-Two) E | The only system in the notes that joins membrane, genome and decoded enzymes | Designed; read as a snippet only | ~P | 2 |
| Universal constructor plus tape | [Sipper 1998](https://fab.cba.mit.edu/classes/865.18/replication/Sipper.pdf) E; [LifeWiki Gemini](https://conwaylife.com/wiki/Gemini) F | Full generality; in Life, 846,278 cells moving once per 33,699,586 generations | 10^7 to 10^11 steps per replication; "highly fragile to mutation" | D to show / never to evolve | 4 |
| A mover gathers loose matter into a copy | [Kriegman et al. 2021](https://www.pnas.org/doi/10.1073/pnas.2112672118) A | Replication with no growth at all | Biological result; digital analogues are swarm and particle systems | ~P | 3 |

Sources differ on small details of the classic loops (6 or 7 states for Byl's loop; 6 or 8 for Reggia's 5-cell loop), and estimates of von Neumann's constructor range from 50,000-200,000 cells against 3,957 to 18,589 cells in actual implementations ([Wikipedia table](https://en.wikipedia.org/wiki/Von_Neumann_universal_constructor?oldid=749342346), E, tertiary). The original papers were not read.

## 6. Behaviour and circuits: a stack, with the connectome as its most honest limit

Every successful published creature is a stack: a fast rhythm or steering layer below, a selector above, and optionally an internal-state or learning layer. Reynolds made the split explicit as action selection, steering and locomotion ([Reynolds 1999](https://www.red3d.com/cwr/papers/1999/gdc99steer.html), A), and the fly is built the same way: effector neurons "are primarily influenced by sensory neurons in the same body part, forming local feedback loops" ([BANC, Nature 2026](https://www.nature.com/articles/s41586-026-10735-w), A).

### Fork H1. How does it decide?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Wiring is the decision; blend steering vectors | [Reynolds 1999](https://www.red3d.com/cwr/papers/1999/gdc99steer.html) A | Path following, flocking | No state | P | 1 |
| Fixed-priority layers that suppress lower ones | [Brooks 1986](https://doi.org/10.1109/JRA.1986.1087032) A | A robot wandering a lab; lower layers keep working as higher ones are added | Hand-authored | P | 1 |
| Authored graph: state machine or behaviour tree | [Isla 2005](https://www.gamedeveloper.com/programming/gdc-2005-proceeding-handling-complexity-in-the-i-halo-2-i-ai) A | About 50 behaviours while "maintaining the transparency of a small system" | State machines turn brittle as they grow ([Colledanchise & Ögren 2018](https://doi.org/10.1201/9780429489105), A) | P | 1 |
| Drives plus chemistry modulating a small network | [Grand et al. 1998](https://link.springer.com/article/10.1023/A:1010042522104) A | Pets that learn, age and breed, in real time on mid-1990s home PCs | Authored genome | P | 2 |
| Planner over a tiny state machine | [Orkin 2006](https://www.gamedevs.org/uploads/three-states-plan-ai-of-fear.pdf) A | Real-time re-planning; the plan is a readable reason | Search cost grows with actions | P | 3 |
| Reward = moving the internal state toward a setpoint | [Keramati & Gutkin 2014](https://elifesciences.org/articles/04811) A | Proof that reward seeking equals physiological stability; anticipation | Needs a model of how actions change internal variables | P | 2 (fits needs that never punish) |
| Active inference | [Friston 2010](https://www.nature.com/articles/nrn2787) A | Reward absorbed into prior preferences | Contested: "FEP is not the general principle it claims to be" ([Raja et al. 2021](https://doi.org/10.1016/j.plrev.2021.09.001), A) | P | 4 |

### Fork H2. How is movement controlled?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Kinematic steering, animation separate | [Reynolds 1999](https://www.red3d.com/cwr/papers/1999/gdc99steer.html) A | Independent of the means of locomotion | No body mechanics | P | 1 |
| Coupled-oscillator pattern generator with a few descending signals | [Ijspeert et al. 2007](https://www.science.org/doi/10.1126/science.1138353) A | One drive signal switches swimming and walking | Gait parameters to set | P | 1 |
| Reflex chains without an oscillator | [Geyer & Herr 2010](https://doi.org/10.1109/TNSRE.2010.2047592) M | The standard alternative | Cited from memory | P | 3 |
| Learned policy that only modulates the oscillators | [Bellegarda & Ijspeert 2022](https://ieeexplore.ieee.org/document/9932888) A | Robust walking under a load of 115% of body mass | Training offline | P run / O train | 2 |
| Body and controller evolved together | [Sims 1994](https://dl.acm.org/doi/10.1145/192161.192167) A | Swimming, walking, jumping, following | Thousands of physics rollouts | O | 3 |
| Torque policy imitating real animals | [Vaxenburg et al. 2025](https://www.nature.com/articles/s41586-025-09029-4) A | Fly walking and flight on 102 degrees of freedom | Large-scale reinforcement learning | O | 4 |

### Fork H3. How does it learn?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Re-randomise parameters when a vital variable leaves its bounds | [Ashby](https://archive.org/details/designforbrainor00ashb) M | Adaptation as random search gated by viability | Cited from memory | P | 1 |
| Fixed weights; recurrent dynamics act as memory | [Slocum et al. 2000](https://rdbeer.pages.iu.edu/Papers/Slocum2000.pdf) A | Small evolved networks catch objects blind and switch attention | Weights found by offline evolution | P run / O evolve | 1 |
| Evolved local Hebbian rules, no reward | [Najarro & Risi 2020](https://proceedings.neurips.cc/paper_files/paper/2020/file/ee23e7ad9b473ad072d57aaa9b2a5222-Paper.pdf) A | From random weights, a quadruped walks and adapts to unseen damage in under 100 steps | 450K plasticity parameters, meta-trained offline | P run / O train | 2 |
| Reward- or modulator-gated plasticity | [Soltoggio & Stanley 2012](https://doi.org/10.1016/j.neunet.2012.06.005) A | The modulation sign switches exploit and re-explore | Small demonstrations | P | 2 |
| Worm-like sparse wiring, trained | [Lechner et al. 2020](https://www.nature.com/articles/s42256-020-00237-3) A | 19 neurons and 253 synapses steer a car | Trained on task data | P run / O train | 3 |
| Only across generations | [Stanley & Miikkulainen 2002](https://ieeexplore.ieee.org/document/1004508) A | Growing topologies from minimal structure, protected by speciation | No lifetime change | O | 3 |

### Fork H4. How do the inner circuits relate to what the user sees?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| The shown circuit is the acting circuit, small enough to read | [Lechner et al. 2020](https://www.nature.com/articles/s42256-020-00237-3) A; [Beer 2003](https://journals.sagepub.com/doi/10.1177/1059712303114001) A | Full explanation of an evolved agent at three levels | Works at 2-20 neurons | P | 1 |
| Network plus displayed drive chemistry | [Grand et al. 1998](https://link.springer.com/article/10.1023/A:1010042522104) A | Drives are causes, not decoration | Authored | P | 1 |
| Perturbation: lesion, activation, pruning to a minimal core | [Nature 2026](https://www.nature.com/articles/s41586-026-11195-y) A | A three-neuron rhythm core isolated by simulated pruning | Pathway-level statements only at large scale | O find / P show | 2 |
| Information-flow tracing | [Beer & Williams 2015](https://onlinelibrary.wiley.com/doi/full/10.1111/cogs.12142) A | An agent "stores cue size information in its body position" | A neuron-only viewer can be truthful and still incomplete | ~D | 3 |

A caution applies to any viewer: with every transistor known, standard analyses still did "not meaningfully describe the hierarchy of information processing in the microprocessor" ([Jonas & Kording 2017](https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1005268), A).

### Fork H5. Where does the wiring come from, up to connectome portions?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Hand design | [Brooks 1986](https://doi.org/10.1109/JRA.1986.1087032) A | Readable, cheap | Bounded by the author | P | 1 |
| Evolution or training offline, shipped as fixed weights | [Slocum et al. 2000](https://rdbeer.pages.iu.edu/Papers/Slocum2000.pdf) A | Minimal cognition in a handful of neurons | Offline cost | P run / O | 1 |
| Connectome sub-circuit for one behaviour | [Nature 2026](https://www.nature.com/articles/s41586-026-11195-y) A; [Lappalainen et al. 2024](https://www.nature.com/articles/s41586-024-07939-3) A; [Zhao et al. 2024](https://www.nature.com/articles/s43588-024-00738-w) A | A 3-neuron walking rhythm per leg; fly motion vision from 64 cell types; worm chemotaxis with 136 of 302 neurons | Free parameters are fitted or trained in two of the three | P run for small cores / O to extract | 2 |
| Whole-brain point-neuron model, untuned | [Shiu et al. 2024](https://www.nature.com/articles/s41586-024-07763-9) A | Predicts which neurons drive feeding and antennal grooming | About 5 CPU-minutes per simulated second per thread for 127,400 neurons | O | 4 |
| Connectome as topology, weights trained | [FlyGM 2026](https://arxiv.org/html/2602.17997) A | Lower error and faster convergence than rewired or random graphs | Unreviewed preprint | O | 4 |

**What the connectome can and cannot carry.** A November 2026 review states that "no study yet combines whole-connectome dynamics with a body and validates both against neural recordings", that edge weights "are synapse counts rather than conductances", that gap junctions are not annotated, and that neuromodulatory signalling "is also absent from a synaptic graph" ([review, PMC13801036](https://pmc.ncbi.nlm.nih.gov/articles/PMC13801036), F). In the worm, measured signal propagation "differs from model predictions that are based on anatomy" ([Randi et al. 2023](https://www.nature.com/articles/s41586-023-06683-4), A), and in theory "a connectome often does not substantially constrain the dynamics of recurrent networks" ([Beiran & Litwin-Kumar 2025](https://www.nature.com/articles/s41593-025-02080-4), A). The embodied fly results of 2026 are a company blog, arXiv preprints and a hobby repository, none peer reviewed. One of them, an untuned 172,433-neuron spiking model in a simulated body, reports reaching 95% of 32 odour sources against 18% for a degree-preserving rewired network, and lists its own omissions: "point neurons with one sign each, chemical synapses only, no neuromodulation" ([arXiv 2610.33881](https://arxiv.org/html/2610.33881v1), F). Sources also disagree on the neuron count of the 2024 whole-brain model (127,400 in the paper's methods; "about 125,000" and "approximately 140,000" on two secondary pages); the paper's figure is 127,400.

So the last rung of the pet's ladder should be read as "a reduced circuit taken from connectome data that reproduces one behaviour", extracted offline and shipped as a small table. That is the part with published support.

**Data-licence facts, with their evidence level.** All of the following rest on excerpts of the projects' own pages or on repository labels seen in search results; no full licence text or LICENSE file was opened.

| Dataset or code | Stated terms | Seen where | Consequence |
|---|---|---|---|
| FlyWire, whole female brain | "made available under license CC BY-NC 4.0" | [flywire.ai/guidelines](https://flywire.ai/guidelines) A | Non-commercial; anything built directly on its tables inherits the term |
| Male CNS, brain and nerve cord (v1.0, June 2026) | "licensed under CC-BY" | [male-cns.janelia.org/download](https://male-cns.janelia.org/download) A | Attribution only |
| BANC, female brain and nerve cord (2026) | "CC BY 4.0" | [Harvard Dataverse record](https://dataverse.harvard.edu/dataset.xhtml?persistentId=doi:10.7910/DVN/7WTH1N) A | Attribution only |
| Whole-brain model code (Shiu) | label "MIT license" | [repository](https://github.com/philshiu/Drosophila_brain_model) A | Code only; its input data are FlyWire-derived, so the non-commercial term applies to the data |
| flygym and flybody body models | label "Apache-2.0 license" | [flygym](https://github.com/NeLy-EPFL/flygym) A; [flybody](https://github.com/TuragaLab/flybody) A | Label only |
| OpenWorm c302 | label "MIT license" | [repository](https://github.com/openworm/c302) A | Label only |
| BAAIWorm/MetaWorm, flyvis, MICrONS data, zebrafish datasets | not seen | — | Unverified |

**Added 2026-12-23:** the data terms and the three code licences were read afterwards; the result is in `docs/sand-pet/LICENCES-fly-brain.md`. A design built on the male CNS or BANC data avoids the non-commercial term. That is an inference from the statements above and must be confirmed against the full licence texts before any data ships.

## 7. Composition: five forks, and a need at every level

Simon's claim that "hierarchic systems will evolve far more quickly than nonhierarchic systems of comparable size" ([Simon 1962](https://faculty.sites.iastate.edu/tesfatsi/archive/tesfatsi/ArchitectureOfComplexity.HSimon1962.pdf), E) is the theory. The practice has a sharper condition: in simulation, complex functions are reached only through simpler ones that are themselves kept and rewarded. Arthur and Polak's system "can create complicated technologies (circuits), but only by first creating simpler ones as building blocks" ([Arthur & Polak 2006](https://onlinelibrary.wiley.com/doi/10.1002/cplx.20130), E). That is the closest published prototype of the project's "level upon level": a random wiring proposer, a need list as the viability test, encapsulation as level closure, and replacement by cheaper circuits.

### Fork A. What is a block?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| A gate or circuit with a truth table | [Arthur & Polak, SFI paper](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/25/61/25617f0e-394e-4a2c-9f60-0dedc2557d82/04-12-042.pdf) E | From NAND to a 4-bit adder, or an 8-bit adder in a streamlined design, in 250,000 steps | About 20 hours of machine time in 2006 ([Arthur's note](https://sites.santafe.edu/~wbarthur/Papers/AP_expt_explanation.pdf), E); fixed need list | ~P in short sessions / O for long runs | 1 |
| A data component on an entity, or a passive tuple | [Raffaillac & Huot 2019](https://dl.acm.org/doi/10.1145/3331150) E; [Gelernter 1985](https://dl.acm.org/doi/10.1145/2363.2433) E | Reuse of behaviours across objects | Not itself generative | P | 1 |
| A program that is a module inside a team | [Kelly et al. 2021](https://dl.acm.org/doi/10.1145/3468857) E | Teams and graphs of teams "appear in an emergent process"; 20 Atari games, two ViZDoom levels | Offline evolution | O | 2 |
| A stack-language instruction, where any sequence is a valid program | [Spector & Robinson 2002](https://link.springer.com/article/10.1023/A:1014538503543) E | No syntax filter needed; variation stays simple | Autoconstructive runs often reach "a stable (though diverse) equilibrium" before solving the task ([Spector & Robinson](http://faculty.hampshire.edu/lspector/pubs/ace.pdf), E) | P | 2 |
| A named, typed function obtained by compression | [Ellis et al. 2021](https://dl.acm.org/doi/10.1145/3453483.3454080) E | "A progressively deepening library of abstractions" | Evaluated on fixed corpora | O | 2 |
| A fixed-length self-modifying byte tape | [BFF 2024](https://arxiv.org/html/2406.19108) F | One level: replicators | No further levels shown | P | 3 |
| A lambda or combinator term | [Mathis et al. 2024](https://arxiv.org/html/2408.12137v2) F | Two organisational levels | Reduction capped at 500 steps; levels do not stack | ~P | 3 |
| A whole program or a statement of a real program | [Romera-Paredes et al. 2023](https://www.nature.com/articles/s41586-023-06924-6) F; [Le Goues et al. 2012](http://ieeexplore.ieee.org/document/6035728) E | Real results on real code | Needs a language model or a test suite; not for an offline phone world | O | 4 |

Representations in which every genome is executable remove the validity filter; representations with a grammar or types buy validity at the price of a designed interface. Bloat depends on the representation: deep program trees grew past 64 million nodes with a population of 48 ([Langdon 2022](https://dl.acm.org/doi/full/10.1145/3539738), E), while graph-encoded programs do not bloat and the reason "is still an open question" ([Miller 2020](https://link.springer.com/article/10.1007/s10710-019-09360-6), E).

### Fork B. How do blocks connect?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Input and output pins with a truth table | [Arthur & Polak 2006](https://onlinelibrary.wiley.com/doi/10.1002/cplx.20130) E | Encapsulated circuits wire like primitives | Boolean only | P | 1 |
| Pattern match on a shared store | [Gelernter 1985](https://dl.acm.org/doi/10.1145/2363.2433) E | Blocks need not know each other | Any block can consume another's data unless guarded | P | 1 |
| Membranes with transport rules | [Berry & Boudol 1992](https://www.sciencedirect.com/science/article/pii/030439759290185I) E | Membranes "force reactions to occur locally" | Designed | P | 1 |
| Typed ports and wiring diagrams; syntax separate from semantics | [Foley et al. 2021](https://royalsocietypublishing.org/rsta/article/477/2250/20210099/82376/Operads-for-complex-system-design-specification) E | "What can be put together" is defined before "what should be" | No empirical study links this to evolutionary search | ~P | 2 |
| Marks in the environment that evaporate | [arXiv 2601.08129](https://arxiv.org/abs/2601.08129) E | Agents coordinate with "no inter-agent messages"; stale work is forgotten | 2026 preprint with language-model agents | P for the mechanism | 2 |
| Concatenate and run as one | [BFF 2024](https://arxiv.org/html/2406.19108) F | Simplest possible interface | Fully exposed insides | P | 3 |
| Function application | [Mathis et al. 2024](https://arxiv.org/html/2408.12137v2) F | Every block is program and data | Needs a reduction cap | ~P | 3 |
| Name plus description plus call signature | [Grand et al. 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/819cebb05f993840e8a52d7564c5c282-Paper-Conference.pdf) E | Naming "boosts performance" when the proposer is a language model | Relevant only if a model or a person proposes | P to store | 2 (for the user as proposer) |

### Fork C. Who proposes combinations?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Random wiring of existing parts | [Arthur's note](https://sites.santafe.edu/~wbarthur/Papers/AP_expt_explanation.pdf) E | Enough to climb a need ladder | Slow; many wasted trials | P | 1 |
| The user, as breeder | [Huizinga et al. 2018](https://direct.mit.edu/artl/article/24/3/157/2904/The-Emergence-of-Canalization-and-Evolvability-in) E | Canalisation, modularity and hierarchy emerged in bred genomes | Throughput bounded by people; models in the human's place gave "clear qualitative differences" ([GECCO 2026](https://dl.acm.org/doi/10.1145/3795095.3805186), A) | P | 1 |
| Simple syntactic mutation (add and delete) | [Helmuth et al. 2018](https://portal.acm.org/doi/10.1145/3205455.3205603) E | Addition and deletion without crossover "equals or outperforms" other operators on synthesis benchmarks | Benchmark-bound | P | 1 |
| Nobody: random collision | [BFF 2024](https://arxiv.org/html/2406.19108) F | Replicators, organisations | One to two levels | P | 2 |
| A scheduler picking the most promising source | [Erman et al. 1980](https://mas.cs.umass.edu/Documents/Erman_Hearsay80.pdf) E | Focus under limited processing | Needs a promise estimate | P | 2 |
| The evolving programs themselves | [Harrington et al. 2012](http://faculty.hampshire.edu/lspector/pubs/p75.pdf) E | Variation operators evolve with the solutions | Equilibria before success | ~P | 3 |
| A language model as mutation operator | [Lehman et al. 2022](https://arxiv.org/abs/2206.08896) E | Hundreds of thousands of working programs in a domain unseen in pre-training | Not available offline on a phone; simple baselines "match or outperform" elaborate pipelines ([arXiv 2602.16805](https://arxiv.org/html/2602.16805), E) | O | 4 |

### Fork D. What decides viability?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Matching one of a list of needs, then lowest cost | [Arthur & Polak, SFI paper](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/25/61/25617f0e-394e-4a2c-9f60-0dedc2557d82/04-12-042.pdf) E | Deep circuit libraries | The list is hand-written; this is the least-solved fork | P | 1 |
| Persistence under decay and a budget | [Jones & Hauert 2026](https://arxiv.org/html/2606.30668) E | With an actively decaying store, agents develop storage management and roles | Preprint; language-model agents | P for the mechanism | 1 |
| Tests that live inside the world and emit copies of whatever passes | [arXiv 2509.03534](https://arxiv.org/abs/2509.03534) E | Selection with no external fitness function; synthesised Church addition | Abstract-level reading | ~P | 2 |
| Test cases, filtered case by case | [Ding et al. 2023](https://dl.acm.org/doi/10.1145/3583131.3590375) E | Widely used parent selection | Needs test cases | P | 2 |
| Quality and novelty per niche | [Pugh et al. 2016](https://www.frontiersin.org/articles/10.3389/frobt.2016.00040/full) E | Diverse, good solutions | The feature space is finite, so it "illuminates" and does not expand | P | 2 |
| Descendants' aggregate performance, not own score | [HGM, ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/821d20219c2f14850af1b5220f0ed13f-Paper-Conference.pdf) E | Avoids discarding blocks whose value is in what they enable | Needs lineage tracking | P | 3 |
| Beating all previous champions | [Digital Red Queen 2026](https://arxiv.org/html/2601.03335) E | "Increasingly general" strategies | Arena tasks only | ~P | 3 |

The host project's rule that needs never punish does not conflict with a budget, provided the two are kept apart: the budget applies to mechanisms inside the lab world, not to the user-facing pet. This separation is this report's design inference; no source addresses it.

### Fork E. How is a level closed and reused?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Encapsulate on need satisfaction; the result becomes a primitive | [Arthur & Polak 2006](https://onlinelibrary.wiley.com/doi/10.1002/cplx.20130) E | Level upon level | Replacement triggers "avalanches of destruction" of dependants ([Arthur's note](https://sites.santafe.edu/~wbarthur/Papers/AP_expt_explanation.pdf), E) | P | 1 |
| Compress: extract the sub-expression that most shortens the solved corpus | [Bowers et al. 2023](https://dl.acm.org/doi/10.1145/3571234) E | 3-4 orders of magnitude faster than the earlier library learner | Fixed corpora; depth of levels not reported in the notes | ~P for small corpora / O | 2 |
| Compress, then name and document | [Grand et al. 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/819cebb05f993840e8a52d7564c5c282-Paper-Conference.pdf) E | Named abstractions are redeployed better | The naming step used a language model | P if the user names | 2 |
| Membrane closure: a self-maintaining set becomes a unit | [Mathis et al. 2024](https://arxiv.org/html/2408.12137v2) F | Robust first-level organisations | Across 455 pairs, coexistence of independently evolved organisations "rarely occurs" | ~P | 3 |
| A team becomes a node other teams point to | [Kelly & Heywood 2017](https://web.cs.dal.ca/~mheywood/OpenAccess/open-kelly17a.pdf) E | Structures deepen "as soon as they perform better" | Offline | O | 3 |
| Archive entry as stepping stone: keep the whole variant | [Zhang et al. 2025](https://arxiv.org/abs/2505.22954) E | Archives beat no-archive ablations | Reuse is implicit; no named sub-blocks | P to store | 2 |

Storing a block is not the same as its being reused. One 2026 paper measured skill reuse below 18% on unseen sites for earlier methods and 31% for its own ([PolySkill, ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/e350897ed832f9cad6f2e223e7acad6d-Paper-Conference.pdf), E). The experiment must therefore count reuse directly; two trace-based metrics, reuse and repetition, exist for evolved programs ([Saini & Spector 2019](https://dl.acm.org/doi/10.1145/3319619.3326908), E). Modularity also does not appear for free. Three published ways to get it: switch between goals that share sub-goals ([Kashtan & Alon 2005](https://www.pnas.org/doi/10.1073/pnas.0503610102), E), charge for every connection ([Clune et al. 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3574393), E), or impose it by encapsulation. They combine, and all three are phone-cheap rules.

## 8. Keeping it inventing: every strategy moves the designer's fixed part, none removes it

### Fork M1. How do we know whether the world is still inventing?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Evolutionary activity statistics against a neutral shadow run | [Channon 2001](http://www.channon.net/alastair/geb/ecal2001/channon_ad_ecal2001.pdf) E | Classes from none to unbounded; requires accumulation, not novelty alone | One component kept forever fakes the unbounded class; use the median ([validation paper](https://gpbib.pmacs.upenn.edu/gecco2005/docs/p137.pdf), E) | P (counters plus a second run) | 1 |
| Compression measures with a noise control | [BFF 2024](https://arxiv.org/html/2406.19108) F; [Hintze 2019](https://direct.mit.edu/artl/article/25/2/198/2923/Open-Endedness-for-the-Sake-of-Open-Endedness) E | "High-order entropy" near 0 for noise, rising when copies fill the soup | A trivial system passes published requirement lists (Hintze) | P | 1 |
| Reuse and depth counters on the library | [Saini & Spector 2019](https://dl.acm.org/doi/10.1145/3319619.3326908) E | Direct measure of composition | No cross-system depth standard exists | P | 1 |
| Change, novelty, complexity and ecology potentials (MODES) | [Dolson et al. 2019](https://direct.mit.edu/artl/article/25/1/50/2915/The-MODES-Toolbox-Measurements-of-Open-Ended) A | In Avida, novelty declined over time ([CIES brief](https://instituteforexoticscience.ca/content/frontier/fr-artificial-life-and-open-ended-evolution.html), S) | Details known from an abstract and one secondary brief | ~P | 2 |
| Lineage hashing | [Self-replicating NCA 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13705881) A | Full-genome hashing "reveals lineage structure that a random-weight probe systematically misses" | Abstract only | P | 2 |
| Novelty in a foundation-model embedding | [Kumar et al. 2025](https://direct.mit.edu/artl/article/31/3/368/132866/Automating-the-Search-for-Artificial-Life-With) E | Human-aligned novelty score | Needs a large model; open-ended only relative to that observer ([Hughes et al. 2024](https://arxiv.org/abs/2406.04268), E) | O | 4 |
| The person watching | [Stanley et al. 2017](https://www.oreilly.com/radar/open-endedness-the-last-grand-challenge-youve-never-heard-of/) E | The field "may ultimately need to retreat somewhat from grasping after a foolproof objective measure" | Subjective | P | 1 (alongside row 1) |

Use one measure of each failing kind, and a sham control for every claim. Metrics chosen at one grid size do not transfer automatically: coarse entropy estimators collapsed to near-identical values on large grids in a 2026 scaling study ([arXiv 2505.15998](https://arxiv.org/html/2505.15998v4), F).

### Fork M2. What do we do when it stalls?

The notes give five causes of a stall: a possibility space fixed in code, tasks fixed from outside, too little interaction between organisms, no route to new levels of individuality, and rules that cannot depend on the system's own state. The strategies below answer one cause each.

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Several limited, depletable resources | [Avida intro](https://www.cse.msu.edu/~ofria/pubs/2009AvidaIntro.pdf) E | Frequency-dependent selection and stable coexistence | The list is designer-given: delays the stall | P | 1 |
| Parasites and hosts | [Vostinar et al. 2021](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2021.739047/full) E | More diversity over long timescales; the benefit of a larger phenotype space appeared only with coevolution | Ecology exhausts itself in Tierra | P | 1 |
| The user as selector of what is interesting | [Kumar et al. 2025](https://arxiv.org/abs/2505.11581) E | Bred representations are unified and factored where trained ones are "fractured and entangled" | Bounded by attention | P | 1 |
| Modularly varying goals | [Kashtan et al. 2007](https://www.pnas.org/doi/10.1073/pnas.0611630104) E | "The harder the problem, the larger the speedup" | Small networks | P | 1 |
| Minimal criterion: meet a threshold, no ranking | [Brant & Stanley 2019](https://dl.acm.org/doi/10.1145/3321707.3321756) A | Mazes "increase in size indefinitely while solutions continue to appear" | Shown in a maze domain only | P | 2 |
| Rule parameters stored in the world state | [Flow-Lenia journal](https://direct.mit.edu/artl/article/31/2/228/130572/Flow-Lenia-Emergent-Evolutionary-Dynamics-in-Mass) A; [Adams et al. 2017](https://www.nature.com/articles/s41598-017-00810-8) E | Species with different physics in one run; state-dependent rules gave unbounded evolution in 1D automata | Small substrates or proposals; no long-run multi-level result | ~P small | 2 |
| Scaffolded grouping into higher-level individuals | [Moreno & Ofria 2022](https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2022.750837/full) E | Division of labour, resource sharing, apoptosis | Grouping capacity and incentive are built in; needed a supercomputer | D | 3 |
| Quality-diversity or novelty archive | [Lehman & Stanley 2011](https://direct.mit.edu/evco/article/19/2/189/1365/Abandoning-Objectives-Evolution-Through-the-Search) A | Beats objective search on deceptive tasks | Saturates a bounded space | P | 2 |
| Coevolve environments and agents | [Wang et al. 2020](https://proceedings.mlr.press/v119/wang20l/wang20l.pdf) E | The enhanced version did not plateau within its run | The original plateaued after about 20,000 iterations; heavy compute | O | 4 |
| Search over whole worlds offline | [Kumar et al. 2025](https://direct.mit.edu/artl/article/31/3/368/132866/Automating-the-Search-for-Artificial-Life-With) E | Finds rules "open-ended like Conway's Game of Life" | Brute force over 262,144 Life-like rules; needs a foundation model | O | 3 |
| Niche construction alone | [Genesis 2026](https://arxiv.org/abs/2607.21631) E | Nothing: complexity identical to the sham control | "Niche construction alone does not break the complexity plateau"; single unreviewed preprint | P | not recommended alone |

Results that pair an inside pressure with a growing space do better than either alone in the cited experiments. No digital system in the notes shows a second, spontaneous transition in individuality on top of an evolved one. A 2026 preprint goes further and proposes that "fixed physics may be structurally unable to support OEE" ([Genesis 2026](https://arxiv.org/abs/2607.21631), E); that is one group's hypothesis, not a result.

## 9. Knowledge as matter is the open frontier; running recombined code is a solved engineering problem

### Fork K1. What physical-like qualities does an item of knowledge get?

The notes found **no** published artificial-life system whose organisms are built from, or feed on, a real corpus of notes, documents or code with physical-like properties and multi-level assembly. The closest are genetic improvement of real programs, an art project whose creatures treat chat conversations "as nutrients" ([Hyborg Agency 2025](https://portal.acm.org/doi/10.1145/3736778), E), and a 2026 agent society whose artifacts are judged by a deterministic simulator "after the agents are removed" ([SwarmWorld 2026](https://arxiv.org/html/2608.26081v1), E). Absence in a short search is weak evidence, but this part of the project has no template to copy.

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Decay of the store itself | [Jones & Hauert 2026](https://arxiv.org/html/2606.30668) E | Forces maintenance; creates selection on what is worth rewriting | Preprint; language-model agents | P | 1 |
| Pheromone level with evaporation and one-hop spread | [arXiv 2601.08129](https://arxiv.org/abs/2601.08129) E | Stale marks are forgotten | Preprint | P | 1 |
| Scent, patch and diet (cue strength, clustering, selection) | [Pirolli & Card 1999](https://psycnet.apa.org/fulltext/1999-11924-001.html) E | A tested model of how foragers allocate effort over information | A theory of human search, not of digital organisms | P | 1 |
| Size and place from metrics | [Wettel et al. 2011](https://dl.acm.org/doi/10.1145/1985793.1985868) E | A significant gain in task correctness and time with 41 participants | A static view, not a living system | P | 2 |
| Typed edges between atomic propositions | [OpenLife 2026](https://arxiv.org/html/2606.31046) E | A graph memory with grounding, causal, temporal links | Preprint | P | 2 |
| Resource cost and lifespan for artifacts | [TerraLingua 2026](https://arxiv.org/html/2603.16910) E | Artifacts "persist beyond individuals, shaping future interactions" | Preprint; language-model agents | P for the mechanism | 3 |

Decay is the cheap alternative to a fitness function for knowledge objects, and it is the first thing to try. Mapping the pet's existing record of physical qualities onto item metadata is consistent with these precedents, but which metadata should map to which quality is not answered by any source.

### Fork K2. How is a recombined program bounded?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Deterministic fuel charged per instruction, paid from a budget | [Wasmtime docs](https://docs.wasmtime.dev/examples-interrupting-wasm.html?highlight=fuel) E; [Ethereum Yellow Paper](https://ethereum.github.io/yellowpaper/paper.pdf) E | "The same program run with the same amount of fuel will always be interrupted at the same location" | More overhead than time-based interruption; no figure found | P (in the project's own interpreter) | 1 |
| Hard step cap per interaction | [BFF 2024](https://arxiv.org/html/2406.19108) F | A program stops after 2^13 characters read | Not an economy | P | 1 |
| A minimal instruction set with no calls to the host | [BFF 2024](https://arxiv.org/html/2406.19108) F; [Digital Red Queen 2026](https://arxiv.org/html/2601.03335) E | Safe by construction; "a safe controlled environment" | Cannot touch real data | P | 1 |
| Static check that rejects loops before running | [Linux eBPF verifier docs](https://www.kernel.org/doc/html/latest/bpf/verifier.html) E | No unbounded program ever runs | Restricts what can be written | ~P | 3 |
| A sound sandbox language (WebAssembly) | [CACM highlight](https://cacm.acm.org/research/bringing-the-web-up-to-speed-with-webassembly) E | A valid program returns typed values, traps or diverges; memory safety | Guarantees "only hold true if the WebAssembly runtime's implementation is correct" ([Bytecode Alliance](https://bytecodealliance.org/articles/security-and-correctness-in-wasmtime), E) | P (browsers ship it) | 2 |
| Time and memory limits with discard | [Romera-Paredes et al. 2023](https://www.nature.com/articles/s41586-023-06924-6) F | Works in practice | Not deterministic | P | 3 |

Fuel is the only bound that doubles as an economy: it can be owned, spent and inherited, which matches fork L4. Determinism matters because the host project tests with plain replayable runs.

### Fork K3. What may a living block touch?

| Solution | Source | Shown to achieve | Cost or known limit | Fit | Rank |
|---|---|---|---|---|---|
| Nothing outside its own tape | [BFF 2024](https://arxiv.org/html/2406.19108) F | No harm possible | No use of real items | P | 1 (first stages) |
| A whitelist of host functions with checked arguments | [Linux eBPF verifier docs](https://www.kernel.org/doc/html/latest/bpf/verifier.html) E | Callable helpers limited per program type | The whitelist is the attack surface | P | 2 |
| Read-only views of items plus an append-only or versioned store | [Gelernter 1985](https://dl.acm.org/doi/10.1145/2363.2433) E | Tuples exist as independent entities until taken | The append-only discipline is this report's inference; no source analyses it | P | 2 |
| A verified host interface | [WaVe 2023](https://www.computer.org/csdl/proceedings-article/sp/2023/933600b986/1OXH4dZquM8) E | Proven isolation of file system and network | Research runtime, not a browser feature | D | 4 |

Two limits stand. Language soundness does not cover semantic harm: a well-typed, fuel-bounded block can still spoil the knowledge it is allowed to write. And the notes found no source that formally analyses the safety of self-modifying or evolving code populations, as opposed to single untrusted programs. The premise's rule therefore stays as written and gains two clauses: user items enter the world as copies, and nothing evolved is ever passed to the host language's own evaluator.

## 10. The protocol: eleven small experiments, each with rivals and a stop rule

The order follows one rule from the notes: instruments before worlds, laws before bodies, bodies before copiers, copiers before composition. Each experiment runs its alternatives side by side on the same seeds, and each has a sham or neutral control, because a 2026 sham-controlled study is the only reason we know niche construction alone did nothing ([Genesis 2026](https://arxiv.org/abs/2607.21631), E). Every run record opens with a format name and version, as the host project requires, and stores its seed so it replays exactly. "Small" means the pet's stated scale: a few thousand grains and a small CPU field grid. Seed counts below are this report's proposals, not values from the literature.

| # | Hypothesis | Alternatives side by side | Measure | Stop rule |
|---|---|---|---|---|
| X0 Instruments | A panel of activity statistics with a shadow run, a compression score with a noise control, and reuse counters can tell three known cases apart: noise, a frozen pattern, and Gray-Scott dividing spots. | The three reference worlds; median against mean activity. | Does each instrument rank the three correctly? | Do not start X1 until all three are separated. If an instrument cannot do it, drop it. |
| X1 Update order | Structures found under a synchronous tick survive asynchronous updating. | Synchronous; random-order; each cell with probability 0.5. | Share of seeds whose structures persist in all three. | If a structure exists only under synchrony, mark it an artefact and do not build on it. |
| X2 Conservation | Conserving matter raises the share of random starts that give a lasting, bounded body. | Non-conserving kernel rule; the same rule with a mass-conserving update; constant-count particles. | Share of 50 seeds with a bounded body at a fixed late step; frame time on the target phone. | Adopt conservation if its share is at least double. If frame time fails on the phone, fall back to constant-count particles. |
| X3 Bodies | One turning law yields growth and division on the pet's grain budget, with density as food. | Turning-law particles; attraction-matrix particles; energy-descent particles; dividing spots as the field baseline. | Body count, division events, mean body size against supplied density. | Keep the two body types with the clearest density response; stop tuning any type after a fixed number of parameter sets with no bounded body. |
| X4 Healing | Structural healing costs less than trained healing and is good enough. | Trail network; bodies kept only if they pass an obstacle-and-noise test; a small neural automaton trained offline with damage. | Recovery share and time after removing a fixed share of matter. | If the trained option recovers less than the structural one, do not ship trained weights. |
| X5 Copier soup | In a phone-sized soup, a seeded or pre-found replicator takes over; an unseeded soup does not within budget. Space slows takeover. | Unseeded; seeded with a replicator found offline from a biased byte distribution; each in well-mixed and 2D layouts; with and without a fuel budget. | Time to first replicator; time to half the soup; compression score; number of coexisting lineages. | If the unseeded arm shows nothing within its step budget, stop it for good and seed. If one lineage holds over half the soup for a fixed span in every 2D run, add a resource limit before going on. |
| X6 Self-maintenance | Conserved matter is enough to keep trivial copiers from winning. | Copying free; copying consumes matter; copying forbidden; spatial against mixed. | Share of runs ending in a single trivial copier; number of distinct self-maintaining sets. | Take the least intrusive arm in which fewer than half the runs end trivial. |
| X7 Composition ladder | Deep blocks are reached only when shallower needs are rewarded. Encapsulation and compression close levels differently. | Need ladder against top need only; random wiring against add-and-delete mutation against the user proposing; closure by encapsulation against closure by compression; with and without a connection cost. | Depth of blocks made of blocks; reuse rate; share of proposals that re-introduce a deleted block; steps to each need. | If the top-need-only arm reaches the top, the ladder claim is wrong for this world: record it. Stop any arm whose depth has not grown for a fixed number of steps. |
| X8 Plateau | Some strategy keeps new activity above the shadow run for longer than a fixed need list does. | Fixed list; goals that switch and share sub-goals; minimal criterion; parasites allowed; the user as selector. | New activity against shadow; median cumulative activity; lineage count; the user's own log of surprises. | Declare a plateau when new activity equals the shadow for a fixed number of windows. Record the time, switch to the next strategy, never extend a flat run. |
| X9 Knowledge as matter | Decay plus a budget selects items that are linked and used; without decay the store only fills. | Decay on and off; scent on and off; marks that evaporate against none; items as copies in every arm. | Which items persist; whether blocks built from items are reused; store size over time. | Stop if persistence does not differ from a random-deletion control: then the mapping of metadata to qualities is wrong, and no source says how to fix it. |
| X10 Circuits | A small circuit that is shown is also the circuit that acts, and a reduced connectome core reproduces one rhythm. | Kinematic steering; coupled oscillators with a drive signal; a three-neuron core per limb taken offline from attribution-licensed data; a random three-neuron control. | Rhythm present or absent; phase relations; whether the on-screen circuit predicts the next move. | Ship the connectome core only if it beats the random control and the full licence text has been read. Otherwise keep the oscillators. |

Three protocol rules cut across the table. First, the per-genome error rate is set, not the per-symbol rate, and stays below about one per copy, because above that selection shifts from fast to robust replicators ([Wilke et al. 2001](https://www.nature.com/articles/35085569), A). Second, every published rule is implemented from its original source where one exists, because one missing inhibition rule kept the classic autopoiesis model from working for over twenty years ([McMullin & Varela 1997](https://www.eeng.dcu.ie/~alife/bmcm-ecal97/bmcm-ecal97.html), E). Third, claimed improvements are checked against the run log: an audit of research agents found that "only 16-29% of the improvements agents claim are real" ([arXiv 2610.02588](https://arxiv.org/abs/2610.02588), A).

## 11. What the literature does not answer, and what was not verified

**Gaps in the literature, as far as the notes reach.** No controlled study compares all space topologies, all time models or all death rules on one platform. No study holds everything fixed and varies only the copy primitive or only the addressing scheme, so the comparisons in section 5 are confounded across systems. No published system combines an emergent substrate, an open-ended generator of needs and explicit level closure. No system shows a third reusable level in an artificial chemistry, or a second spontaneous transition in individuality. No head-to-head benchmark compares the main automated search styles on one substrate with one budget. Embedding novelty and activity statistics have reportedly never been run on the same runs ([CIES brief](https://instituteforexoticscience.ca/content/frontier/fr-artificial-life-and-open-ended-evolution.html), S). No source measures depth of reuse in a comparable way across approaches. No source analyses the safety of evolving code populations. No browser port of mass-conserving Lenia with parameters carried by matter was found. And no organism in the literature eats a real corpus.

**Evidence strength.** No paper was read from start to finish by any note-taker. The six note files used six different tag schemes; this report maps them to F, E, A, S and M as defined at the top. Claims that rest on abstracts only include most of the pattern-formation classics (Pearson, Keller-Segel, Vicsek, Swift-Hohenberg results), Hutton's replicating cells, MODES, most behaviour and connectome papers, and the licence statements. Claims that rest on secondary pages include Tierra's mutation rates, the Particle Life rule, the Physarum mechanism, the Amoeba numbers, and the 23-of-50 Avida figure. Items cited from memory and not opened include Braitenberg, Ashby, and the reflex-walking reference; their details need checking.

**Unreviewed 2026 material.** The following carry weight in this guideline and were preprints, blogs or project pages when read, with peer-review status unchecked: the BFF follow-up (arXiv 2607.01483) and the Z80 coevolution paper (2607.09211); the conservation-and-criticality result (2606.23115, three seeds); Field Life (2611.32844); the randomness-in-NCA study (2609.36797); CARL (2608.26116); Genesis (2607.21631); the stigmergy, SwarmWorld, TerraLingua and decaying-store papers; FlyGM (2602.17997) and the embodied whole-CNS model (2610.33881); the no-fitting worm on Research Square; the code-evolution critiques (2602.16805, 2605.20086, 2609.19799); and two independent BFF replications that are personal pages. Treat each as a lead, not a result.

**Licences.** No repository licence file was opened in any of the six research passes. Every code repository named in this report or its sources (Flow-Lenia, ASAL, Field Life, the combinatory-chemistry simulator, Avida, CuBFF, the WebGL and WebGPU ports, the particle labs, the worm and fly model code, and the program-evolution tools) has an **unverified licence**. The data-licence statements in section 6 come from excerpts of the projects' own pages. Read the full text before any code or data is reused.

**Conflicts between notes, in one place.** Whether interaction creates replicators (2024) or only spreads them (2026); whether copiers dominate an unfiltered lambda soup (1990s account) or usually do not (2024 re-run); whether Tierra's reaper kills the oldest (a later summary) or the top of an error-adjusted queue (Ray's own text); state and cell counts for the classic loops and for von Neumann's constructor; the neuron count of the whole-brain fly model; and whether niche construction sustains novelty (listed as a strategy, refuted alone by one sham-controlled preprint). Where they conflict this report follows the primary text and the later study, and says so.

**Coverage.** Not reached by the searches: Wolfram's rule classes and Langton's lambda parameter, Sugarscape, Polyworld's and ALIEN's energy models, gene-regulatory encodings, spatial and aggregate computing, memetics and formal cultural-evolution models, and anything published after about October 2026 that the partial coverage of the 2026 conference proceedings missed.

## Conclusion

The notes change the project's central sentence. It was "self-arising complexity plateaus, designed composition does not". It should read: **both plateau, at the edge of whatever was fixed in advance, and the experiment is the craft of choosing what to fix.** The evidence favours fixing very little physics (local, conserved, asynchronous), fixing the interface between blocks firmly, and leaving the list of needs open, because the need list is where every composition system so far has run out. On a phone, the open need list has one affordable source: the person holding it. The literature's best-supported role for a human is selector of what is interesting, not author of outcomes, and that is the role a pet already gives its owner.

Two consequences follow for how to judge the work. Success is not "open-ended evolution": in the sources found, only one self-contained artificial system has passed the strictest activity test ([Channon 2024](http://www.channon.net/alastair/papers/channon-ArtificialLifeJournal2024a-authorsFinalVersion.pdf), E). Success is a measured depth of reused blocks, a record of when each strategy went flat, and one honest answer to a question no paper has yet asked: what happens when the food is a person's own notes and code. The stop rules matter more than the hypotheses, since a flat run that is stopped, logged and replaced is a result, and a flat run that is extended is not.
