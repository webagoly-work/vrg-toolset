# Pattern-forming, growing and self-organising substrates for artificial life

Research date: 2026-12-23. Every item carries its year.

**How to read the source marks.** After each link:
- `[page]` = I opened the paper or project page itself in this session and read the passages relevant to the claim (via an excerpting fetch, so not necessarily every line of the page).
- `[abstract]` = I read only the abstract or a search excerpt of the primary source.
- `[secondary]` = the claim comes from another page describing the work.
- `[memory]` = stated from background knowledge of the literature; the linked source was NOT opened in this session and the detail should be checked before it is relied on.

**Licences.** I opened no licence file of any repository in this session. Every repository named below has an **unverified licence**.

---

## 1. Lenia and descendants

### Takeaway
Lenia is a continuous cellular automaton (convolve with a ring kernel, pass through a bell-shaped growth function, add a small step) that yields hundreds of soliton "creatures"; its descendants fix its two main limits: Flow-Lenia (2023/2025) adds mass conservation and lets rule parameters travel with the matter (multi-species, in-world evolution), Particle Lenia (2022) restates it as particles minimising a local energy, and Asymptotic Lenia gives a PDE form that can be analysed and optimised directly. By 2025-2026 the frontier is ecosystem-scale Flow-Lenia explored by curiosity-driven search and agents that steer solitons in closed loop.

### Cited Findings

**Lenia (Chan; arXiv 2018, published 2019)**
- Lenia is "a two-dimensional cellular automaton with continuous space-time-state and generalized local rule"; "more than 400 species in 18 families have been identified, many discovered via interactive evolutionary computation"; the patterns are described as "geometric, metameric, fuzzy, resilient, adaptive, and rule-generic". — [arXiv:1812.05433](https://arxiv.org/abs/1812.05433) `[abstract]`
- Rule as summarised by the Flow-Lenia authors: a growth field U is computed with kernels K and growth functions G, and "a small portion of the growth is then added to activations A^t to give the next state A^{t+dt}". — [arXiv:2212.07906 (HTML)](https://arxiv.org/html/2212.07906) `[page]`
- The classic Orbium-family kernel is the polynomial bump `(4d(1-d))^4` with a polynomial growth rule; a browser port runs the convolution directly in a fragment shader with ping-pong float textures and toroidal wrap, "no CPU loop, no FFT". — [lenia-webgl repository README](https://github.com/AtsuyaTsuchida/lenia-webgl) `[secondary]` (README excerpt only; licence unverified)
- In plain Lenia a creature is defined by both its field configuration and the rule parameters, so "two creatures can coexist in the same universe only when they are supported by the same set of parameters". — [Particle Lenia article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]`

**Lenia and Expanded Universe (Chan, 2020)**
- The rule "was generalized into higher dimensions, multiple kernels, and multiple channels"; the architecture "approaches what can be seen as a recurrent convolutional neural network". Using "semi-automatic search e.g. genetic algorithm" the author found "polyhedral symmetries, individuality, self-replication, emission, growth by ingestion" and "virtual eukaryotes that possess internal division of labor and type differentiation". — [arXiv:2005.03742](https://arxiv.org/abs/2005.03742) `[abstract]`

**Flow-Lenia (Plantec et al.; ALIFE 2023, journal version Artificial Life 31(2), 2025)**
- Flow-Lenia is "a mass conservative extension of Lenia"; the affinity map U is computed as in Lenia but is used to move matter rather than create it. Matter is moved with *reintegration tracking*, "a semi-Lagrangian grid based algorithm thought as a reformulation of particle tracking in screen space", which conserves total mass by summing masses that land in the same cell. — [arXiv:2212.07906 (HTML)](https://arxiv.org/html/2212.07906) `[page]`
- Consequence for search: "most of patterns do not grow indefinitely into spatially global patterns ... therefore SLPs [spatially localised patterns] are much more common and easier to find", whereas in earlier Lenia "one needs to search or evolve for patterns that are both non-vanishing and non-exploding". Interesting creatures were found by "random and manual search", starting from a 40x40 patch of uniform random matter. — [arXiv:2212.07906 (HTML)](https://arxiv.org/html/2212.07906) `[page]`
- Parameter embedding: a parameter map P assigns a rule-parameter vector to each location; it is "attached" to the matter and flows with it, "allowing for multi-species simulations". A large run used a 1024x1024 grid seeded with 144 creatures of distinct parameters, 200k time steps, softmax sampling as the mixing rule where matter of different parameters meets, and random mutations every 500 steps. — [arXiv:2212.07906 (HTML)](https://arxiv.org/html/2212.07906) `[page]`
- Cost: JAX implementation, "255 µs ± 3.11 µs per step on Tesla T4 GPU with 1 channel, 10 kernels and 128x128 world size". — [arXiv:2212.07906 (HTML)](https://arxiv.org/html/2212.07906) `[page]`
- The 2025 journal version adds that "using the evolutionary activity framework and other metrics, we shed light on the emergent evolutionary dynamics taking place in this system". — [Artificial Life 31(2):228](https://direct.mit.edu/artl/article/31/2/228/130572/Flow-Lenia-Emergent-Evolutionary-Dynamics-in-Mass) `[abstract]`
- The conference paper says a notebook with implementation and demo is available. — [ALIFE 2023 proceedings](https://direct.mit.edu/isal/proceedings/isal2023/35/131/116921) `[abstract]`

**Particle Lenia (Mordvintsev, Niklasson, Randazzo; 2022)**
- Particle Lenia "can be seen as another perspective on the Flow Lenia model: we represent moving matter as a population of particles, rather than a scalar field" (Lagrangian instead of Eulerian). Stated advantages: mass conservation "simply follows from the constant number of particles"; different rules can be attached to individual particles; it "scales well when switching from 2D to 3D space" (the same code runs 3D unchanged). — [Particle Lenia article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]`
- Rule (from the article's JAX listing): each particle sums a ring-shaped kernel over the others to get a Lenia field U = w_k · Σ exp(-((r-µ_k)/σ_k)²); growth G = exp(-((U-µ_g)/σ_g)²); repulsion R = (c_rep/2) Σ max(1-r,0)²; energy E = R − G; every particle moves down the gradient of *its own* E (dx/dt = −∇E). Example parameters: µ_k=4.0, σ_k=1.0, w_k=0.022, µ_g=0.6, σ_g=0.15, c_rep=1.0, 200 particles, dt=0.1, Euler integration. — [Particle Lenia article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]`
- The model is "a collective of agents that try to minimize their individual objective functions", which "gives rise to behaviors that have dramatically different characteristics from global energy minimization". Creatures were found by hand with an interactive browser demo (https://znah.net/lenia). — [Particle Lenia article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]`

**Sensorimotor Lenia (Hamon, Etcheverry, Chan, Moulin-Frier, Oudeyer; preprint 2024, Science Advances 2025)**
- Method: "combining algorithms for diversity search, curriculum learning, and gradient descent" (the diversity search is an IMGEP) to find Lenia rules whose patterns are "localized structures that move around and react in a coherent and highly robust manner to external obstacles, maintain their integrity, and have strong capabilities to generalize to new environments". — [Science Advances, doi:10.1126/sciadv.adp0834](https://www.science.org/doi/10.1126/sciadv.adp0834) `[page]`
- Obstacles are a separate channel with its own rule that "senses the obstacle channel and updates the learnable channel". A pattern counts as a sensorimotor agent if it passes a soliton test, a moving test, and scores robustness ≥ 0.95 in the basic obstacle test. Generalisation was tested on nine perturbation families: obstacle number/size/speed, asynchronous and noisy cell updates, noisy initial state, and change of scale. Hand-made baselines were taken from the original Lenia collection, on a 256x256 grid. — [Science Advances, doi:10.1126/sciadv.adp0834](https://www.science.org/doi/10.1126/sciadv.adp0834) `[page]`

**Asymptotic Lenia (PDE form) — 2025 analyses**
- "The PDE formulation of Asymptotic Lenia enables rigorous analysis using dynamical systems theory": a mathematical explanation of four solution classes (solitons, rotators, periodic and chaotic patterns), conditions for a global attractor with fractal dimension > 4, the Kaplan-Yorke dimension as a complexity measure, and an open-source Lyapunov-exponent implementation. — [ALIFE 2025 proceedings](https://direct.mit.edu/isal/proceedings/isal2025/37/6/134084) `[abstract]`
- "The Glider Equation for Asymptotic Lenia" (2025): the condition for a travelling pattern is derived analytically and used "as a loss function" so that "gradient descent methods can successfully discover stable glider configurations", including faster gliders; "many optimized patterns result in transient gliders that eventually destabilize"; the paper links Asymptotic Lenia to neural field models. — [arXiv:2508.04167](https://arxiv.org/abs/2508.04167) `[abstract]`

**2025-2026 Lenia work**
- "Exploring Flow-Lenia Universes with a Curiosity-driven AI Scientist" (arXiv 2505.15998; v3 dated 24 Aug 2026, v4 later): IMGEP is adapted "to large environments of interacting patterns, using simulation-wide metrics such as evolutionary activity, compression ratio, and multi-scale matter distribution". Setups: 512x512 grid, 3 channels, 45 kernels, 5x10^5 steps for the mixing-rule study; 256x256, 3 channels, 9 kernels, 10,000 steps for the diversity search. Mixing rules compared: weighted average, stochastic selection, softmax selection, gene-wise selection, dot-product selection and a new "negotiation" rule. Discovered dynamics include "dense matter clusters akin to colonies, behavior resembling allopatric speciation, feeding". A scaling study reran 40 trials at six spatial scales and seven horizons (up to 320,000 steps; 1,680 simulations) and found "macro-scale organization with no analogue at the base scale"; coarse-grained entropy metrics lose discriminating power on big grids; "larger grids host more distinct local parameters". — [arXiv:2505.15998v4](https://arxiv.org/html/2505.15998v4) `[page]`; [v3](https://arxiv.org/html/2505.15998v3) `[abstract]`
- "Adaptive Exploration in Lenia with Intrinsic Multi-Objective Ranking" (2025): evolves Lenia populations ranked against each other on "distinctiveness, population sparsity, and homeostatic regulation". — [arXiv:2506.02990](https://arxiv.org/abs/2506.02990) `[abstract]`
- "Expanding the Mathematical Foundations of Artificial Life" (ALIFE 2026): expands Lenia to 28 kernel and 16 growth-function families, four geometries (flat, spherical, toroidal, hyperbolic) and LLM-written expressions; MAP-Elites over 125,000+ evaluations lit 291 niches; the LLM-guided search found a curvature-coupled term cos(4π·∇²A) modulating the growth centre, outside the function class standard Lenia can express. — [ALIFE 2026 proceedings](https://direct.mit.edu/isal/article/doi/10.1162/ISAL.a.1034/138171/Expanding-the-Mathematical-Foundations-of) `[abstract]`
- "The Artificial Experimentalist" / CARL (arXiv 2608.26116, 2026): an autotelic reinforcement-learning agent intervenes in a running Lenia "through minimal, local perturbations"; it finds stable solitons at a higher rate than heuristic baselines, steers soliton direction with few interventions, and lets a human guide solitons through mazes in real time. — [arXiv:2608.26116v2](https://arxiv.org/html/2608.26116v2) `[abstract]`

### Inferences
- The family offers three interchangeable "matter" representations of one idea (field with free growth; field with conserved flow; particles), so a design guideline can treat "Eulerian vs. Lagrangian" and "conserved vs. non-conserved" as two independent forks.
- Mass conservation is the cheapest known way to make bodies easy to find (no explosion, no vanishing) and is the prerequisite, in this family, for several species sharing one world.
- Where rule parameters live decides what can evolve: global parameters (Lenia) give one species per world; parameters carried by matter (Flow-Lenia) or by particles (Particle Lenia) give ecology inside one world.
- Per-step cost is one or more convolutions per kernel; the reported 255 µs/step at 128x128 with 10 kernels suggests real-time rates on a browser GPU for small grids, but ecosystem runs (512-1024 grids, 45 kernels, 10^5-10^6 steps) are batch jobs.

### Gaps
- I did not open the full Lenia 2019 paper body, so the exact kernel/growth equations and time-step values are given only through secondary descriptions.
- The exact Flow-Lenia flow formula (affinity gradient blended with a mass-concentration gradient to stop matter piling up) is in the paper but was not in the excerpts I read; confirm in [arXiv:2212.07906](https://arxiv.org/abs/2212.07906) before quoting it.
- No dedicated primary source for "Asymptotic Lenia" itself (Kawaguchi et al., ALIFE 2021) was opened; only the two 2025 papers that build on it.
- I found no published WebGPU implementation of Flow-Lenia with parameter embedding; whether reintegration tracking has been ported to a browser shader is unconfirmed.
- I found no 2026 paper reporting open-ended evolution in Flow-Lenia that is claimed to be unbounded; the 2026 work reports ecosystem-like dynamics and scaling behaviour, not unbounded innovation.

---

## 2. Neural cellular automata (NCA)

### Takeaway
An NCA replaces the hand-written CA rule with a tiny neural network shared by all cells and trained by gradient descent (or evolution) so that a seed grows into, holds, and regrows a target; the 2020 recipe (16 channels, fixed gradient filters, ~8k parameters, stochastic updates, alive mask, sample pool, damage during training) is still the base. Later work removes its built-in orientation (isotropic, steerable), makes it discrete (DiffLogic CA, 2025), puts many competing NCAs in one world (Biomaker CA 2023, Petri Dish NCA 2025, Digital Ecosystems 2026), and analyses why it heals.

### Cited Findings

**Growing NCA (Mordvintsev, Randazzo, Niklasson, Levin; Distill 2020)**
- Perception: fixed Sobel filters estimate x and y gradients of each of 16 state channels; with the cell's own state this gives a 48-dimensional perception vector. Update: 1x1 convolutions and ReLU; "approximately 8,000 parameters"; the output is added to the state (residual update). — [Distill, Growing Neural Cellular Automata](https://distill.pub/2020/growing-ca/) `[page]`
- Stochastic update: each cell's update is zeroed with probability 0.5 during training, to avoid needing a global clock. Alive masking: a cell is empty, and all its channels are zeroed, unless a "mature" cell (alpha > 0.1) is in its 3x3 neighbourhood; growth starts from a single seed cell. — [Distill, Growing Neural Cellular Automata](https://distill.pub/2020/growing-ca/) `[page]`
- Three training regimes: *growing* models reach the target but "some patterns explode, some decay"; *persistent* models use a pool of 1024 states (batch of 32 sampled, worst replaced by the seed, outputs written back) and "often develop some regenerative capabilities without being explicitly instructed"; *regenerating* models are trained with random circular erasures of pool samples, which "increase[s] the basin of attraction for our target pattern". — [Distill, Growing Neural Cellular Automata](https://distill.pub/2020/growing-ca/) `[page]`
- The Distill article runs an interactive in-browser demo. — [Distill, Growing Neural Cellular Automata](https://distill.pub/2020/growing-ca/) `[page]` (demo technology not inspected; see Gaps)

**Self-organising textures (Niklasson, Mordvintsev, Randazzo, Levin; Distill 2021)**
- Same NCA model, but the loss is the distance between Gram matrices of VGG activations for the NCA output and a template image, after 32-64 steps. The learned solution "is not time-invariant ... it is constantly changing"; e.g. bubbles "move at different speeds, yet they never collide", and "a damaged bubble can re-grow". — [Distill, Self-Organising Textures](https://distill.pub/selforg/2021/textures/) `[page]`

**Isotropic and steerable NCA (2022-2023)**
- The original model is anisotropic: its rule "implies the presence of an external factor that orients the cells". Isotropic NCA removes this and still grows asymmetric targets by "(1) breaking symmetries using structured seeds or (2) introducing a rotation-reflection invariant training objective and relying on symmetry-breaking caused by asynchronous cell updates". — [arXiv:2205.01681](https://arxiv.org/abs/2205.01681) `[abstract]`
- Implementation note: anisotropy comes from the Sobel filters; isotropic filters (Laplacian, later also gradient-magnitude) replace them. — [IsoNCA project page](https://google-research.github.io/self-organising-systems/isonca) `[abstract]`
- Steerable NCA (2023): "each cell [is] responsible for its own orientation by allowing it to 'turn' as determined by an adjustable internal state", giving cells of varying orientation in one pattern. — [arXiv:2302.10197](https://arxiv.org/abs/2302.10197) `[abstract]`

**NCA for 3D bodies, machines and robots (2021-2022)**
- 3D NCAs grow structures "such as castles, apartment blocks, and trees, some of which are composed of over 3,000 blocks", and "when trained for regeneration, the system is able to regrow parts of simple functional machines". — [arXiv:2103.08737](https://arxiv.org/abs/2103.08737) `[abstract]`
- Regenerating soft robots (Horibe, Walker, Risi; 2021): damaged simulated soft robots "partially regenerate their original morphology through local cell interactions alone and regain some of their ability to locomote". — [Springer chapter](http://link.springer.com/chapter/10.1007/978-3-030-72812-0_3) `[abstract]`
- Follow-up (2022): robots are evolved for locomotion, then regeneration is trained by gradient descent; they regain "more than 80% of their functionality, even after severe types of morphological damage". — [Genetic Programming and Evolvable Machines](https://link.springer.com/article/10.1007/s10710-022-09433-z) `[abstract]`

**NCA for control and memory (2022-2026)**
- A 2026 review ("Neural cellular automata: Applications to biology and beyond classical AI") reports NCAs that first self-assemble a robot body with tissue, sensor and actuator cells and then use the same intercellular communication as the control policy for 2D navigation; 3D self-assembly and behavioural policies; HyperNCA, where a 3D NCA grows the weights of a policy network (Lunar Lander); and NCAs applied to ARC-AGI-1. — [Physics of Life Reviews, 2026](https://www.sciencedirect.com/science/article/pii/S1571064525001757) `[abstract]`
- Empowered NCA (2022) and its 2023 follow-up: adding empowerment (an information-theoretic measure) as a second objective when *evolving* NCAs for morphogenesis gives higher fitness; short-delay empowerment yields NCAs that are "more stable and ... capable of generalizing better to unseen homeostatic challenges". — [arXiv:2205.06771](https://arxiv.org/html/2205.06771v2) `[abstract]`; [GECCO 2023](https://portal.acm.org/doi/10.1145/3583131.3590469) `[abstract]`
- EngramNCA (2025): cells have public state plus private memory channels; a GeneCA grows different morphologies from seeds holding immutable "gene" encodings and a GenePropCA changes the private memory without changing visible state, allowing "hierarchical and coexisting morphologies". — [arXiv:2504.11855](https://arxiv.org/html/2504.11855) `[abstract]`
- Universal NCA (2025): an NCA trained by gradient descent to perform matrix multiplication and transposition, and to emulate a neural network solving MNIST inside the CA state. — [GECCO 2025 Companion](https://dl.acm.org/doi/10.1145/3712255.3734310) `[abstract]`

**Many NCAs in one world**
- Biomaker CA (Randazzo, Mordvintsev; 2023): plant-like agents on a 2D grid in JAX. Cell types include unspecialised, root (absorbs earth nutrients), leaf (absorbs air nutrients) and flower (can reproduce, costs more energy). Immutable and Sun materials generate nutrients that diffuse through earth and air cells. Each agent has three models (parallel, exclusive, reproduce operations) that see neighbouring types, states and agent ids plus a random number. Configurable: nutrient absorption and caps, operation costs, dissipation (maintenance cost), maximum lifetime. Supports in-environment evolution by mutation and "petri dish" meta-evolution. — [arXiv:2307.09320 (HTML)](https://arxiv.org/html/2307.09320) `[page]`
- Coralai (2024): NCA organisms with HyperNEAT-evolved rules interact through Taichi GPU kernels and evolve by "local survival, merging, and mutation"; an exploratory slime-mould-like physics shows "competition between sessile and mobile organisms, cycles of resource depletion and recovery, and symbiosis". — [arXiv:2406.09654](https://arxiv.org/html/2406.09654) `[abstract]`
- Petri Dish NCA (Zhang et al., 2025): "multiple, independent NCA agents ... coexist, compete, and adapt within a shared environment", and "each agent ... continually updates its parameters via gradient descent during the simulation itself"; the single goal is self-replication; interaction is through differentiable attack and defence channels; reported behaviours: "cyclic dynamics, cooperation, and persistent complexity growth". — [PD-NCA paper page](https://pub.sakana.ai/pdnca) `[abstract]`
- Digital Ecosystems (2026): interactive PD-NCA that "runs entirely in the browser via TensorFlow.js and WebGL"; adds a soft growth gate, spatial concentration, local win-rate feedback and emergency respawn. Mechanism summary: at each pixel every species emits attack and defence vectors, dot products are summed, a softmax gives competition weights, and all species train online on a growth loss. — [Digital Ecosystems paper (PDF)](https://pub.sakana.ai/digital-ecosystem/paper/paper.pdf) `[abstract]`
- PBT-NCA (ALIFE 2026): population-based training evolves a population of PD-NCAs for "historical behavioral novelty and contemporary visual diversity". — [ALIFE 2026 proceedings](https://direct.mit.edu/isal/proceedings/isal2026/38/89/138188) `[abstract]`
- Self-replicating NCA (2026): every grid cell carries its own tiny network; a cell persists only by cloning a living neighbour with mutated weights. In 24 long runs (1000 generations, 200x200) the substrate was "persistent and self-maintaining in 20 of the 24"; raising phenotypic diversity collapsed genotypic diversity and vice versa. — [PMC13705881](https://pmc.ncbi.nlm.nih.gov/articles/PMC13705881) `[abstract]`

**Discrete NCA: Differentiable Logic CA (Miotti, Niklasson, Randazzo, Mordvintsev; web article and ALIFE 2025)**
- Cell state is binary; perception and update are both differentiable logic-gate networks, trained end-to-end and run fully discrete at inference; the new state is output directly instead of an incremental (ODE-like) update. Milestones: learning Game of Life, a checkerboard robust to noise and damage, growing a lizard, a multi-colour pattern. Claimed as the first use of differentiable logic-gate networks in a recurrent architecture. — [ALIFE 2025 proceedings](https://direct.mit.edu/isal/proceedings/isal2025/37/54/134069) `[abstract]`; [DiffLogic CA article](https://google-research.github.io/self-organising-systems/difflogic-ca/) `[page]`
- Details: the lizard used a 20x20 target, 128-bit cell state, 12 steps, a central seed and periodic boundaries; the coloured letter was 16x16 over 15 steps with 8 colours. The checkerboard circuit generalised to a larger grid, kept the pattern under permanent cell damage, and repaired itself when damaged cells came back. Asynchronous updates work for simpler patterns. Training complex patterns "required extensive hyper-parameter tuning". — [DiffLogic CA article](https://google-research.github.io/self-organising-systems/difflogic-ca/) `[page]`

**Resolution and newer analyses (2025-2026)**
- "Neural Cellular Automata: From Cells to Pixels" (arXiv 2025; listed as SIGGRAPH 2026 by a community literature index): an NCA on a coarse grid plus "a lightweight implicit decoder that maps cell states and local coordinates to appearance", rendering at arbitrary resolution while keeping growth, regeneration and dynamics, on grids and meshes. — [arXiv:2506.22899](https://arxiv.org/abs/2506.22899) `[abstract]`; venue from [NCA literature index](http://www.neural-cellular-automata.org/literature) `[secondary]`
- "Structured Fluctuations and the Information Dynamics of Self-Maintenance in Growing NCA" (Entropy, 2026): self-repair is "a return toward a pre-damage recurrent state"; suppressing small-magnitude updates outside a radius covering about 74% of alive cells "significantly impairs recovery"; transfer entropy shows "corrective inward flow near the damage site" with outward perturbation spread farther away. — [Entropy 28(8):893](https://www.mdpi.com/1099-4300/28/8/893) `[abstract]`
- "Where Does Randomness Matter in Neural Cellular Automata?" (arXiv, Sept 2026): asynchronous training passed the quality test in 10/10 runs versus 3/10 for synchronous; of grow-only models that pass the same reconstruction test, 8 of 10 drift off-target by 4,096 steps, while all persist- and regenerate-trained models keep the target; "damage recovery separates persist from regenerate". — [arXiv:2609.36797](https://arxiv.org/html/2609.36797) `[abstract]`
- "Channel-Aware Training, Not Closed-Loop Control, Drives Robust Regeneration in NCA" (NeurIPS 2026 listing): adding an evolved controller for global "chemical" broadcast channels gave little benefit across five independently trained models; the robustness came from training with the channels present; controller settings did not transfer between models and were often harmful. — [NeurIPS 2026 virtual page](https://neurips.cc/virtual/2026/loc/sydney/175741) `[abstract]`

### Inferences
- NCA is the only family here where the *target body is specified in advance* and the rule is found by gradient descent; in Lenia and particle systems the rule is given and bodies are discovered. A guideline can present this as the fork "designed target vs. discovered creature".
- Healing in NCA is an attractor property bought during training (pool + damage), not a separate repair mechanism; the 2026 analyses support this reading and warn that grow-only training does not give long-term stability.
- Multi-agent NCA (Biomaker, PD-NCA, self-replicating NCA) converge on the same idea as Flow-Lenia's parameter embedding: the rule is stored in, and inherited with, the matter.
- A standard NCA step is one 3x3 convolution plus two small dense layers per cell, so inference is cheap and fits fragment shaders; training needs autodiff and is the expensive part. Online-learning variants (PD-NCA) need autodiff at run time, yet one was shipped in the browser with TensorFlow.js/WebGL.

### Gaps
- Goal-guided NCA (Sudhakaran et al., 2022) was named in the brief; my search did not return it and I did not open it. Its claim (a goal encoding perturbs cell states so the same NCA can be steered to different shapes or movements) is `[memory]` only; check [arXiv:2205.06806](https://arxiv.org/abs/2205.06806), an identifier I am giving from memory and have not verified.
- I did not confirm from the page source which browser technology the Distill demos use (WebGL shaders vs. TensorFlow.js).
- The SIGGRAPH 2026 venue for "From Cells to Pixels" comes from a third-party index, not from the publisher.
- No quantitative training-cost figures (GPU hours) were found in the passages read.

---

## 3. Particle systems

### Takeaway
Particle substrates get lifelike bodies from very small motion laws: asymmetric attraction matrices (Clusters / Particle Life), one turning rule (Primordial Particle Systems, which grow and divide), heterogeneous boids recipes (Swarm Chemistry, which self-repair and evolve), and trail-following agents (Jones's Physarum model, which builds and heals transport networks). Cost is dominated by neighbour search (uniform grids on the GPU) or avoided entirely by coupling particles through a field; all run in the browser at 10^4-10^6 particles.

### Cited Findings

**Clusters / Particle Life (Ventrella; Mohr 2018-; others)**
- Ventrella's Clusters is "an asymmetrical particle system with ambiguous entities" (page last updated February 2025); it inspired Tom Mohr's Particle Life, which "simplified the rules for elegance". — [Ventrella, Intro to Clusters](https://www.ventrella.com/Clusters/intro.html) `[page]`
- Rule as described by a 2026 browser tool: every particle belongs to a species; "each species attracts or repels each other species by an amount set in a matrix"; a particle feels only neighbours within a set distance; the pull of A on B need not equal B on A, "so the forces break Newton's third law: one species can chase another that flees". Results: "clusters, chains, layered cells and moving groups". The page credits Ventrella (origin), Mohr (simplified form), CodeParade (2018) and Hunar Ahmad (2022) for their own versions. — [GeoPatternLab Particle Life tool](https://geopatternlab.com/tools/particle-life) `[secondary]`
- Mohr's reference app is written in Java and uses "parallel processing and space partitioning". — [particle-life.com](https://particle-life.com/) `[page]` (repository licence unverified)
- A Rust + wgpu lab (2026) runs Particle Life with up to 8 species, a GPU uniform grid rebuilt every step and fixed-point force sums for exact replay; it reports "membranes, cells, serpents, rotating suns and predator-prey chases". — [primordia repository README](https://github.com/skulitom/primordia) `[secondary]` (licence unverified)
- Physics context: non-reciprocal cross-interactions that "evade Newton's third law" are a recognised class in active matter, appearing in predator-prey systems and mixtures of active and passive particles. — [Marchetti, Boulder School lecture notes 2024 (PDF)](https://boulderschool.yale.edu/sites/default/files/files/BSS2024/Boulder_2024_Lecture_Notes_Marchetti1.pdf) `[abstract]`

**Primordial Particle Systems (Schmickl, Stefanec, Crailsheim; Scientific Reports 2016)**
- "A simple motion law for moving and interacting self-propelled particles leading to a self-structuring, self-reproducing and self-sustaining life-like system." — [Sci. Rep. 6:37969](https://www.nature.com/articles/srep37969) `[page]`
- Rule: every particle moves at one speed and each step turns by α + β·N·sign(R − L), with N the neighbours within radius r and L, R those on its left and right. — [GeoPatternLab tool page](https://geopatternlab.com/tools/particle-life) `[secondary]` (formula not in the excerpts I read of the paper itself)
- Default parameters r = 5, α = 180°, β = 17°, v = 0.67; cell-like structures emerge at about 0.08 particles per space unit in a 250x250 space. A typical cell has about 48 particles, a spore about 18; after 100,000 steps the runs held on average 50.54 ± 0.36 cells and 19.14 ± 1.32 spores. Cells divide into two cells that grow back to full size; spores grow into cells. There is a critical surrounding particle density for replication (Θ = 0.054 p/su); at lower densities (0.03-0.035) cells stay at 35-41 particles. — [Sci. Rep. 6:37969](https://www.nature.com/articles/srep37969) `[page]`

**Swarm Chemistry (Sayama; 2009 onward, review 2024/2025)**
- Heterogeneous self-propelled particles steer by Boids-like kinetic rules; each agent has its own kinetic parameters, so types can be mixed. — [Swarm Chemistry homepage](https://bingweb.binghamton.edu/~sayama/SwarmChemistry) `[abstract]`
- Morphogenetic Swarm Chemistry: particles change type (re-differentiation) and pass recipes to neighbours, which "naturally resulted in swarms' abilities to grow, self-assemble, and even self-repair after external perturbations". — [arXiv:2409.01469](https://arxiv.org/html/2409.01469v1) `[page]`
- Evolutionary Swarm Chemistry: visible "organisms" "chase each other, consume or get consumed by other organisms, and self-replicate by binary fissions as they become large", with the number of particles fixed, so "all the evolutionary dynamics are purely informational"; an example run uses 10,000 particles. — [arXiv:2409.01469](https://arxiv.org/html/2409.01469v1) `[page]`; published as [Phil. Trans. R. Soc. A 383:20240143 (2025)](https://royalsocietypublishing.org/rsta/article/383/2289/20240143/112776/Swarm-systems-as-a-platform-for-open-ended) `[abstract]`

**Physarum transport networks (Jones; Artificial Life 16(2), 2010)**
- "Using simple local behaviors based on chemotaxis, the mobile agent population spontaneously forms complex and dynamic transport networks"; parameter maps show spots, labyrinths and reticulated patterns by chemoattraction, and regular spot arrays and stripes by chemorepulsion; long-term behaviours include "circular contraction of network lacunae and bifurcation of network paths to maintain network connectivity". — [UWE repository record](https://uwe-repository.worktribe.com/output/980579/characteristics-of-pattern-formation-and-evolution-in-approximations-of-physarum-transport-networks) `[abstract]`, doi:10.1162/artl.2010.16.2.16202
- Mechanism: a particle layer and a trail grid; each particle has a heading and three forward sensors (left, front, right), turns toward the strongest reading, moves and deposits; the trail is diffused with a 3x3 mean filter and multiplied by a decay factor each step. Tunable: sensor distance, size and angle, step size, rotation angle, deposit amount, decay. — [Sage Jenson, physarum](https://cargocollective.com/sagejenson/physarum) `[secondary]`
- Browser/GPU: a 2026 simulator runs "millions of agents" with WebGPU compute shaders (integer atomics, deterministic per seed) and a WebGL2 fallback, up to four strains, with an optional tube-flow pressure field after Tero, Kobayashi and Nakagaki (2007); networks "connect food, flee light, shrink, heal and compete". — [physarum-slime-mold repository README](https://github.com/KarstenSiemer/physarum-slime-mold) `[secondary]` (licence unverified). A native wgpu lab reports about 3-5 million agents at 1080p. — [primordia repository README](https://github.com/skulitom/primordia) `[secondary]` (licence unverified)

**Flocking and active matter (Vicsek et al., 1995)**
- Particles move "with a constant absolute velocity and at each time step assume the average direction of motion of the particles in their neighborhood with some random perturbation added"; the model shows a kinetic phase transition from no net transport to collective motion. — [Phys. Rev. Lett. 75, 1226](https://journals.aps.org/prl/abstract/10.1103/PhysRevLett.75.1226) `[abstract]`

**Newer particle-based work (2024-2026)**
- ASAL (2024/2025) searched Boids and Particle Life with foundation models and reports previously unseen Boids life-forms. — [Artificial Life 31(3):368](https://direct.mit.edu/artl/article/31/3/368/132866/Automating-the-Search-for-Artificial-Life-With) `[abstract]`
- Microcosmos (arXiv 2607.02954, 2026): a "GPU-native, fully differentiable" engine in JAX where lifeforms are elastic filament chains in a 2D viscous fluid (Lattice Boltzmann fluid, immersed-boundary coupling, grid-based steric repulsion instead of pair checks). Filaments are folded into target shapes by gradient descent; swimming and foraging controllers (a shared per-node CPPN, evolved by NEAT) are evolved; cost is linear up to half a million particles; a live WebGPU demo exists. Birth, death and self-assembly are named as future work. — [Microcosmos release post](https://alife.institute/en/blog/microcosmos-release) `[page]` (repository licence unverified)

### Inferences
- Bodies in particle systems are held by three different things: asymmetric pairwise forces (Particle Life), a density-dependent turning law (PPS) and a self-reinforcing field (Physarum trails); these are genuine alternatives, not variants.
- PPS is the smallest published rule that shows growth and division with a density threshold, making "environmental particle density" a ready-made food variable.
- Field-mediated particle systems (Physarum, Particle Lenia with a rasterised field, Microcosmos) scale linearly with particle count; pairwise systems need a spatial grid to avoid quadratic cost.
- Fixed particle number with informational evolution (Evolutionary Swarm Chemistry) is the particle-world analogue of Flow-Lenia's mass conservation plus parameter embedding.

### Gaps
- Hunar Ahmad's version of Particle Life is credited only via a secondary page; I did not open his repository or video.
- The PPS turning formula was confirmed only on a secondary page, not in the paper excerpts.
- Reynolds's Boids (1987) was not opened; it is referenced only through Sayama's descriptions.
- Jones's paper itself is paywalled at the publisher; mechanism details come from a secondary description and the abstract.
- I found no peer-reviewed 2025-2026 paper analysing Particle Life specifically (as opposed to using it as a search substrate).

---

## 4. Reaction-diffusion and morphogenesis

### Takeaway
Reaction-diffusion gives spots, stripes, mazes and, in Gray-Scott, spots that grow, divide and die of overcrowding; Swift-Hohenberg explains how a patch of pattern can stay localised (bistability plus pinning); Keller-Segel adds moving matter that aggregates by chemotaxis; and growth of the domain itself selects and stabilises pattern sequences. Rule-based growth (L-systems, embryomorphic engineering) covers branching and programmed body plans. All field models are stencil computations that run easily in WebGL.

### Cited Findings

**Gray-Scott (Pearson, Science 1993; Lee et al., Nature 1994)**
- Simulations of a simple reaction-diffusion model reveal "a surprising variety of irregular spatiotemporal patterns" that arise "in response to finite-amplitude perturbations"; some "consist of spots that grow until they reach a critical size, at which time they divide in two. If in some region the spots become overcrowded, all of the spots in that region decay into the uniform background." — [Science 261:189](https://www.science.org/doi/10.1126/science.261.5118.189) `[abstract]`
- Equations: ∂u/∂t = D_u∇²u − uv² + F(1−u); ∂v/∂t = D_v∇²v + uv² − (F+k)v, with F the feed rate and k the kill rate. — [LimbNET Gray-Scott tutorial](https://limbnet.embl.es/tutorials/gray-scott) `[secondary]`
- Self-replicating spots were then observed in the laboratory in the ferrocyanide-iodate-sulphite reaction, with "repeated growth and replication ... for a wide range of experimental parameters". — [Nature 369:215](https://www.nature.com/articles/369215a0) `[abstract]`
- Munafo's extended Pearson classification names classes by Greek letters, including self-replicating spots (lambda), stable solitons (nu), pulsating solitons (zeta), moving spots (alpha), "warring microbes" (epsilon), worms (mu), mazes (kappa), and a "U-skate world" (pi); a WebGL explorer covers them. — [mrob.com Xmorphia](http://mrob.com/pub/comp/xmorphia) `[page]`; [WebGL Gray-Scott Explorer](http://www.mrob.com/pub/comp/xmorphia/ogl/index.html) `[page]`
- Browser cost reference points: a WebGL 2 lab uses 32-bit float ping-pong textures at 128² to 1024² lattices with a Canvas 2D fallback; another page runs a 512x512 grid live with the nine-point stencil and a whole-parameter-map view. — [gray-scott-reaction-lab README](https://github.com/designdelulu/gray-scott-reaction-lab) `[secondary]` (licence unverified); [evoluteur reaction-diffusion page](https://evoluteur.github.io/reaction-diffusion) `[page]`
- The map of Gray-Scott behaviour is mostly dull; "the life is in a thin, curved band" of feed/kill values. — [evoluteur reaction-diffusion page](https://evoluteur.github.io/reaction-diffusion) `[secondary]`

**Swift-Hohenberg localised states**
- The Swift-Hohenberg equation u_t = r·u − (1+∂_x²)²u + N(u) with quadratic-cubic nonlinearity "exhibits a remarkable wealth of stable spatially localized states", related to "homoclinic snaking". — [Burke & Knobloch, Phys. Rev. E 73:056211 (2006)](https://link.aps.org/doi/10.1103/PhysRevE.73.056211) `[abstract]`
- Why a patch stays a patch: "the two key ingredients for the formation of localized states near Turing instabilities are (i) bistability, and (ii) pinning"; bistability arises when the Turing instability is subcritical. — [Dawes, arXiv:1008.3789 (2010)](https://arxiv.org/html/1008.3789v1) `[page]`
- In 2D, localised hexagon patches and strips exist where the trivial state and hexagons are both stable, and snake: at each parameter value in the snaking region infinitely many patch widths exist. — [Lloyd et al., SIAM J. Appl. Dyn. Syst. (2008)](https://epubs.siam.org/doi/10.1137/070707622) `[abstract]`
- 2026: the complex cubic-quintic Swift-Hohenberg equation has localised *dynamic* states (localised travelling and standing waves, rotating spots and breathing spots attached to a disk wall). — [Chaos 36:073128 (2026)](https://pubs.aip.org/aip/cha/article/36/7/073128/3398710/Localized-dynamic-patterns-in-the-complex-cubic) `[abstract]`

**Keller-Segel chemotaxis**
- Keller and Segel (1970) treat slime-mould aggregation "as a breakdown of stability caused by intrinsic changes in the basic parameters", in a homogeneous population with no distinguished cells. — [J. Theor. Biol. 26:399](https://www.sciencedirect.com/science/article/pii/0022519370900925) `[abstract]`
- 2025: in mass-conserving Keller-Segel models, aggregates compete for mass and coarsen, "driven by self-amplifying mass transport and aggregate coalescence"; the lateral instability follows a nullcline-slope criterion analogous to spinodal decomposition. — [Phys. Rev. E (2025), doi:10.1103/c9px-mdhs](https://journals.aps.org/pre/abstract/10.1103/c9px-mdhs) `[abstract]`

**Patterns on growing domains**
- Crampin, Gaffney and Maini (1999) derive a general equation adding domain growth to reaction-diffusion; for exponential growth in 1D they predict and numerically find a frequency-doubling sequence of patterns, and "domain growth may be a mechanism for increased robustness of pattern formation". — [Bull. Math. Biol. 61:1093](http://link.springer.com/10.1006/bulm.1999.0131) `[abstract]`

**L-systems and growth grammars**
- L-systems "provide a useful framework for modelling the development of multicellular structures and organisms"; the parametric extension lets molecular-level processes (diffusion-decay, reaction-diffusion, auxin transport) run inside the growing structure, and a 2019 extension adds Gillespie stochastic simulation. — [in silico Plants (2019), doi:10.1093/insilicoplants/diz009](https://doi.org/10.1093/insilicoplants/diz009) `[abstract]`
- A historical guide to plant modelling with L-systems by Prusinkiewicz exists. — [algorithmicbotany.org paper (PDF)](https://algorithmicbotany.org/papers/a-look-at-the-visual-modeling-of-plants-using-l-systems.pdf) `[abstract]`

**Morphogenetic engineering (Doursat, Sayama, Michel; book 2012)**
- The field explores "self-architecturing" systems and the programmability of self-organisation. — [Springer book page](https://link.springer.com/book/10.1007/978-3-642-33902-8) `[abstract]`
- Embryomorphic Engineering combines "chemical gradient diffusion (providing positional information to the agents), gene regulatory networks (triggering their differentiation into types, thus patterning), and cell division or aggregation (creating structural constraints, thus reshaping)"; one genotype shared by all agents makes the phenotype "modular, programmable and reproducible"; shown for 2D/3D swarms and graph topologies. — [Springer chapter](https://link.springer.com/chapter/10.1007/978-3-642-33902-8_11) `[abstract]`

### Inferences
- Gray-Scott's replicating-spot regime is the cheapest substrate with birth, growth, division and density-dependent death, but its "bodies" have no heredity: every spot is the same species because F and k are global. Making F and k local fields would be the reaction-diffusion equivalent of Flow-Lenia's parameter embedding (my inference; I found no source doing exactly this in the passages read).
- Three distinct published reasons a localised body does not spread or vanish: substrate depletion around a spot (Gray-Scott), bistability plus front pinning (Swift-Hohenberg), and conserved mass with self-attraction (Keller-Segel, Flow-Lenia).
- Mass-conserving Keller-Segel coarsens (big aggregates eat small ones), so on its own it tends toward one body; persistent multi-body worlds need a counter-mechanism such as division or turnover.
- L-systems and embryomorphic engineering *program* a body plan top-down, the opposite pole from discovered solitons; they fit a fork labelled "grammar/genome-specified growth".

### Gaps
- Turing's 1952 paper was not opened; I rely on later papers' references to "Turing instability". Source for a guideline citation: Turing, "The Chemical Basis of Morphogenesis", Phil. Trans. R. Soc. B 237 (1952) `[memory]`.
- Differential growth: my search for a primary source returned nothing usable. From `[memory]` only: the usual algorithm is a chain (or mesh) of nodes with neighbour attraction, short-range repulsion from all nearby nodes, alignment smoothing, and edge subdivision when an edge grows too long, giving folded, coral-like forms; Nervous System's "Floraform" is the best-known design application. I have no verified URL for this and no paper read; treat it as unverified.
- Pearson's paper body (the twelve-class map and parameter values) is paywalled; only the abstract was read.
- I did not find, in this session, a 2025-2026 paper on reaction-diffusion bodies with heredity.

---

## 5. Automated discovery

### Takeaway
Four search styles are now established: hand/interactive search, evolutionary and quality-diversity search (Leniabreeder), curiosity-driven goal exploration (IMGEP, often with gradient descent inside), and foundation-model-guided search (ASAL, with ASAL++ and LLM-written rule terms in 2025-2026). The newest step is closed-loop agents that intervene during a run (CARL, 2026) and diversity search over whole ecosystems rather than single creatures.

### Cited Findings

**Intrinsically motivated goal exploration (Reinke, Etcheverry, Oudeyer; ICLR 2020)**
- POP-IMGEP algorithms "initially developed for learning of inverse models in robotics" are applied to a continuous Game of Life (Lenia); they "combine intrinsically motivated goal exploration and unsupervised learning of goal space representations", and the paper compares ways to define and learn the goal space for finding diverse spatially localised patterns. — [project page](https://intrinsically-motivated-discovery.github.io/index.html) `[abstract]`
- The IMGEP loop in the 2025-2026 Flow-Lenia work: sample a goal in a metric space, pick parameters from a previous simulation that came close, mutate them, run, compute metrics, repeat; it "illuminates significantly more of the metric space than random search". — [arXiv:2505.15998v3](https://arxiv.org/html/2505.15998v3) `[abstract]`; [v4](https://arxiv.org/html/2505.15998v4) `[page]`
- The authors frame cheap large-scale diversity search as "a principled scaffold for designing subsequent, more expensive experiments", with an interactive exploration tool to keep scientists in the loop. — [arXiv:2505.15998v4](https://arxiv.org/html/2505.15998v4) `[page]`

**Quality-diversity (Leniabreeder; Faldor & Cully, ALIFE 2024)**
- "Quality-Diversity ... is an effective framework for the automatic discovery of diverse self-organizing patterns"; Leniabreeder "can leverage both manually defined diversity criteria ... as well as unsupervised measures of diversity". — [ALIFE 2024 proceedings](https://direct.mit.edu/isal/proceedings/isal2024/36/85/123508) `[abstract]`

**Foundation-model-guided search (ASAL; Kumar et al., arXiv Dec 2024, Artificial Life 31(3) 2025)**
- ASAL uses vision-language foundation models and poses three searches: *supervised target* (a simulation whose trajectory in the model's embedding space matches a sequence of prompts), *open-endedness* (a simulation with high historical novelty at each time step), and *illumination* (a set of simulations far from their nearest neighbours). — [Artificial Life 31(3):368](https://direct.mit.edu/artl/article/31/3/368/132866/Automating-the-Search-for-Artificial-Life-With) `[abstract]`; [project blog](https://sakana.ai/asal) `[abstract]`
- It works across Boids, Particle Life, Game of Life, Lenia and NCA; results include "previously unseen Lenia and Boids life-forms" and "cellular automata that are open-ended like Conway's Game of Life"; the foundation model also lets previously qualitative phenomena be measured "in a human-aligned way". — [Artificial Life 31(3):368](https://direct.mit.edu/artl/article/31/3/368/132866/Automating-the-Search-for-Artificial-Life-With) `[abstract]`

**2025-2026 follow-ups**
- ASAL++ (2025): a second foundation model (Gemma-3) proposes new evolutionary targets from a simulation's visual history; matching one new prompt per iteration "promotes greater visual novelty", matching the whole prompt sequence gives "more coherent and interpretable evolutionary sequences"; tested in Lenia. — [arXiv:2509.22447](https://arxiv.org/html/2509.22447v1) `[abstract]` (repository licence unverified)
- LLM-written rule terms inside MAP-Elites found a Lenia term outside the standard function class (see section 1). — [ALIFE 2026 proceedings](https://direct.mit.edu/isal/article/doi/10.1162/ISAL.a.1034/138171/Expanding-the-Mathematical-Foundations-of) `[abstract]`
- Intrinsic multi-objective ranking (distinctiveness, sparsity, homeostasis) for Lenia populations (2025). — [arXiv:2506.02990](https://arxiv.org/abs/2506.02990) `[abstract]`
- Gradient descent on an analytic condition (the Glider Equation) finds gliders in Asymptotic Lenia (2025). — [arXiv:2508.04167](https://arxiv.org/abs/2508.04167) `[abstract]`
- Curriculum + IMGEP + gradient descent finds obstacle-robust agents in Lenia (Science Advances 2025). — [doi:10.1126/sciadv.adp0834](https://www.science.org/doi/10.1126/sciadv.adp0834) `[page]`
- Closed-loop discovery and control (CARL, 2026): open-loop methods "set initial conditions, execute a full simulation, and observe the outcome"; CARL's goal-conditioned policy intervenes during the run and generalises zero-shot to unseen rules. — [arXiv:2608.26116v2](https://arxiv.org/html/2608.26116v2) `[abstract]`
- PBT-NCA (ALIFE 2026): meta-evolution of Petri Dish NCA populations for historical novelty plus visual diversity. — [ALIFE 2026 proceedings](https://direct.mit.edu/isal/proceedings/isal2026/38/89/138188) `[abstract]`

**Open-endedness measures used on these substrates**
- Evolutionary activity, compression ratio and multi-scale entropy/matter distribution as simulation-wide metrics (Flow-Lenia, 2025-2026); coarse entropy estimators (4x4, 8x8 blocks) collapse to near-identical values on large grids. — [arXiv:2505.15998v4](https://arxiv.org/html/2505.15998v4) `[page]`
- Historical novelty in a foundation-model embedding space (ASAL). — [Artificial Life 31(3):368](https://direct.mit.edu/artl/article/31/3/368/132866/Automating-the-Search-for-Artificial-Life-With) `[abstract]`
- Kaplan-Yorke dimension from Lyapunov exponents as a complexity measure for continuous CA (2025). — [ALIFE 2025 proceedings](https://direct.mit.edu/isal/proceedings/isal2025/37/6/134084) `[abstract]`
- Phenotypic measures (cell-type frequency, entropy, cell variance) versus genotypic measures (hash of the full weight vector) in self-replicating NCA; full-genome hashing "reveals lineage structure that a random-weight probe systematically misses" (2026). — [PMC13705881](https://pmc.ncbi.nlm.nih.gov/articles/PMC13705881) `[abstract]`

### Inferences
- The four search styles differ in what a human must supply: a judgement (interactive), descriptors and a fitness (QD), a goal space (IMGEP), a text prompt or nothing (ASAL). A guideline can offer them as alternatives ordered by how much prior intent they need.
- Gradient descent is usable wherever the substrate is differentiable (Lenia in JAX, NCA, Particle Lenia, Microcosmos) and is routinely nested inside a diversity search rather than used alone, because the outcome landscape is chaotic.
- Metrics chosen at one grid size do not transfer automatically to larger worlds (the 2026 scaling study), so a measurement plan should be re-validated per scale.

### Gaps
- I read only abstracts for Leniabreeder, ASAL and ASAL++; descriptor definitions, compute budgets and the exact foundation models (ASAL is commonly described as using CLIP and DINOv2 — `[memory]`, not verified this session) need the paper bodies.
- I found no published head-to-head benchmark comparing IMGEP, QD and ASAL on the same substrate with the same budget.
- No source read here claims that any of these substrates has demonstrated unbounded open-ended evolution; all claims are of "steps toward" or "signs of".

---

## 6. Self-repair, regeneration and Levin's multiscale competency

### Takeaway
Levin's programme supplies the biological argument that a body is a collective of competent cells holding a rewritable, stored target pattern (bioelectric "pattern memory"), with xenobots and anthrobots as evidence that unmodified cells build new, functional bodies without selection for them. Digital models take this up directly: NCAs trained with damage regrow, and evolving competent cells (an NCA) evolves faster and generalises better than evolving the pattern directly.

### Cited Findings

**Framework**
- TAME (Levin, 2022) treats morphogenesis as "an example of basal cognition" and animal bodies as "collective intelligence of cell groups"; developmental bioelectricity ("pre-neural use of ion channels and gap junctions") scales "cell-level feedback loops into anatomical homeostasis"; this "multi-scale competency" architecture has "important implications for plasticity of bodies and minds, greatly potentiating evolvability". — [Frontiers in Systems Neuroscience 16:768201 (2022)](https://www.frontiersin.org/journals/systems-neuroscience/articles/10.3389/fnsys.2022.768201/full) `[abstract]`
- Multiscale competency architecture (2023): molecular networks, cells, tissues, organs, organisms and swarms each solve "problems (with some degree of competency) in its own action space", and "each level deforms the energy landscape for the levels below and above". — [Animal Cognition (2023), doi:10.1007/s10071-023-01780-3](https://link.springer.com/article/10.1007/s10071-023-01780-3) `[page]`
- Pattern memory: "the standing pattern of resting potential differences which instructively determines the number of heads that will be built is quite literally the memory of the collective intelligence of the body"; it is "long-term stable, yet labile (rewritable)" and "can even be latent until needed". — [Animal Cognition (2023)](https://link.springer.com/article/10.1007/s10071-023-01780-3) `[page]`
- 2026: a two-part article in Biological Theory defends TAME as an approach to goal-directedness, arguing current approaches cannot accommodate the bioelectric and synthetic-morphology results. — [Biological Theory (2026), doi:10.1007/s13752-025-00524-5](https://link.springer.com/article/10.1007/s13752-025-00524-5) `[abstract]`

**Xenobots and anthrobots**
- Kinematic self-replication (Kriegman, Blackiston, Levin, Bongard; PNAS 2021): synthetic multicellular assemblies "replicate kinematically by moving and compressing dissociated cells in their environment into functional self-copies"; it "arises spontaneously over days rather than evolving over millennia"; AI methods designed shapes that "postpone loss of replicative ability". — [PNAS 118(49):e2112672118](https://www.pnas.org/doi/10.1073/pnas.2112672118) `[abstract]`
- Anthrobots (Gumuskaya et al.; Advanced Science, online 2023, issue 2024): each "begins as a single cell, derived from the adult human lung, and self-constructs into a multicellular motile biobot" over about two weeks; diameters 30-500 µm; cilia-driven speeds 5-50 µm/s; motion types from tight loops to straight lines correlate with morphology (fully polarised or wholly ciliated, spherical or ellipsoidal). — [Advanced Science, doi:10.1002/advs.202303575](https://advanced.onlinelibrary.wiley.com/doi/10.1002/advs.202303575?af=R) `[abstract]`
- Anthrobot life cycle (2025): morphogenesis, maturation and demise are characterised quantitatively; they acquire "neural repair capabilities without exogenous genetic circuits or inorganic scaffolds". — [Advanced Science, doi:10.1002/advs.202409330](https://advanced.onlinelibrary.wiley.com/doi/full/10.1002/advs.202409330) `[abstract]`

**Digital counterparts**
- Growing NCA (2020; Levin is a co-author) shows regeneration from damage, greatly strengthened by training with damage. — [Distill](https://distill.pub/2020/growing-ca/) `[page]`
- Hartl, Risi, Levin (Entropy 2024): cells of an NCA are evolved to self-assemble a 2D target while the reliability of each cell's state regulation is varied from direct encoding (no competency) to a full multiscale competency architecture; "an evolutionary process proceeds much more rapidly when evolving the functional parameters of an MCA compared to evolving the target pattern directly", and evolved MCAs "generalize well toward system parameter changes and even modified objective functions". — [Entropy 26(7):532](https://www.mdpi.com/1099-4300/26/7/532) `[abstract]`
- Bioelectric codes in NCA (IEEE, 2025): NCAs evolved with three ways for tissue to interpret a bioelectric pattern; all reach target morphologies; "direct pattern organisms show an emergent robustness to changes in initial anatomical configurations", "indirect pattern organisms show an emergent robustness to bioelectrical perturbation", and direct-pattern organisms can repattern after development. — [IEEE Xplore 11018651](https://ieeexplore.ieee.org/document/11018651) `[abstract]`
- Hierarchical (multiscale) NCA (ALIFE 2024): inter-scale connectivity supports "mutational robustness and evolvability through the formation of neutral networks", with the same outcome reachable through different multiscale pathways. — [ALIFE 2024 proceedings](https://direct.mit.edu/isal/article/doi/10.1162/isal_a_00747/123448/Enabling-Evolvability-with-Neutral-Networks-in) `[abstract]`
- 2026 review (Physics of Life Reviews) presents NCAs as models of "robust and generalizing goal-directed dynamics without centralized control", including controlling and regenerating composite robot morphologies. — [ScienceDirect S1571064525001757](https://www.sciencedirect.com/science/article/pii/S1571064525001757) `[abstract]`
- 2026 mechanism studies of NCA healing (attractor return, structured micro-fluctuations; channel-aware training rather than closed-loop control) are listed in section 2. — [Entropy 28(8):893](https://www.mdpi.com/1099-4300/28/8/893) `[abstract]`; [NeurIPS 2026 page](https://neurips.cc/virtual/2026/loc/sydney/175741) `[abstract]`

### Inferences
- Levin's "stored target pattern that cells work to restore" maps onto three digital mechanisms already published: an attractor learned in rule weights (NCA), a separate slow pattern-memory layer that tissue reads (the bioelectric-code NCA; EngramNCA's private channels), and an environment-supplied target (goal-guided control).
- Kinematic self-replication is a body-formation route that needs no growth at all: a mover gathers loose matter into a copy. Evolutionary Swarm Chemistry and PPS (growth by absorbing free particles) are the closest digital analogues among the substrates here.
- The competency result (evolving competent parts beats evolving the pattern) argues for putting error-correction in the cells of a digital world before adding evolution on top.

### Gaps
- The original planarian two-headed "pattern memory" experiments and the first xenobot paper (Kriegman et al., PNAS 2020) were not opened; I cite only later papers that describe them.
- All Levin-related items except the 2023 Animal Cognition paper were read as abstracts only.
- I found no 2026 experimental (wet-lab) xenobot/anthrobot paper in this session; the newest experimental item found is the 2025 anthrobot life-cycle paper.
- TAME is a perspective/framework; its claims about cognition are interpretive and contested, and I did not survey the critiques.

---

## 7. Design forks: at least three published answers per question, plus cost and browser readiness

### Takeaway
For each of the five body questions the literature offers three or more genuinely different mechanisms, spread across the four substrate families; no single substrate answers all five best. Every family has a working browser implementation, so the choice can be made on behaviour rather than feasibility.

### Cited Findings

**A. How does a body form?**
1. *Soliton condensing from random matter under a kernel-and-growth rule* — Lenia; in Flow-Lenia localised patterns are common because mass is conserved. [arXiv:1812.05433](https://arxiv.org/abs/1812.05433) `[abstract]`; [arXiv:2212.07906](https://arxiv.org/html/2212.07906) `[page]`
2. *Learned developmental program from one seed cell* — Growing NCA; DiffLogic CA for a discrete version. [Distill](https://distill.pub/2020/growing-ca/) `[page]`; [DiffLogic CA](https://google-research.github.io/self-organising-systems/difflogic-ca/) `[page]`
3. *Spontaneous clustering of self-propelled particles under one turning law* — PPS cells and spores. [Sci. Rep. 6:37969](https://www.nature.com/articles/srep37969) `[page]`
4. *Sorting by an asymmetric attraction matrix* — Clusters / Particle Life. [Ventrella](https://www.ventrella.com/Clusters/intro.html) `[page]`
5. *Finite-amplitude perturbation of a reaction-diffusion medium* — Gray-Scott spots. [Science 261:189](https://www.science.org/doi/10.1126/science.261.5118.189) `[abstract]`
6. *Chemotactic aggregation of a homogeneous population* — Keller-Segel. [J. Theor. Biol. 1970](https://www.sciencedirect.com/science/article/pii/0022519370900925) `[abstract]`
7. *Programmed self-assembly: gradients for position, gene regulatory network for type, division for shape* — embryomorphic engineering. [Springer chapter](https://link.springer.com/chapter/10.1007/978-3-642-33902-8_11) `[abstract]`
8. *A mover compresses loose cells into a copy (kinematic replication)* — xenobots. [PNAS 2021](https://www.pnas.org/doi/10.1073/pnas.2112672118) `[abstract]`

**B. How does it hold together?**
1. *Mass conservation plus flow toward high affinity* — Flow-Lenia. [arXiv:2212.07906](https://arxiv.org/html/2212.07906) `[page]`
2. *Each particle descends its own energy: ring-kernel attraction to a preferred density, short-range repulsion* — Particle Lenia. [article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]`
3. *Learned attractor (pool training for persistence) with an alive mask* — NCA. [Distill](https://distill.pub/2020/growing-ca/) `[page]`; attractor analysis [Entropy 2026](https://www.mdpi.com/1099-4300/28/8/893) `[abstract]`
4. *Bistability plus front pinning* — Swift-Hohenberg localised states. [arXiv:1008.3789](https://arxiv.org/html/1008.3789v1) `[page]`
5. *Self-reinforcing trail: deposit, diffuse, decay, follow* — Physarum model. [Jenson](https://cargocollective.com/sagejenson/physarum) `[secondary]`
6. *Density-dependent turning that traps particles in a rotating cell* — PPS. [Sci. Rep. 6:37969](https://www.nature.com/articles/srep37969) `[page]`
7. *Recipe sharing between neighbours keeps a heterogeneous swarm coherent* — Morphogenetic Swarm Chemistry. [arXiv:2409.01469](https://arxiv.org/html/2409.01469v1) `[page]`

**C. How does it grow?**
1. *Absorbing free matter from the surroundings, with a density threshold* — PPS (spores grow into cells; replication above 0.054 p/su). [Sci. Rep. 6:37969](https://www.nature.com/articles/srep37969) `[page]`
2. *Growth by ingestion and emission in multi-channel Lenia* — Expanded Universe. [arXiv:2005.03742](https://arxiv.org/abs/2005.03742) `[abstract]`
3. *Cell-by-cell expansion from a seed under a learned rule* — NCA. [Distill](https://distill.pub/2020/growing-ca/) `[page]`
4. *Nutrient economy: roots and leaves absorb, energy pays for new cells and flowers* — Biomaker CA. [arXiv:2307.09320](https://arxiv.org/html/2307.09320) `[page]`
5. *Spot grows to a critical size, then divides; overcrowding kills* — Gray-Scott. [Science 261:189](https://www.science.org/doi/10.1126/science.261.5118.189) `[abstract]`
6. *Domain growth doubles the pattern's frequency* — reaction-diffusion on growing domains. [Bull. Math. Biol. 1999](http://link.springer.com/10.1006/bulm.1999.0131) `[abstract]`
7. *Rewriting rules add modules* — L-systems. [in silico Plants 2019](https://doi.org/10.1093/insilicoplants/diz009) `[abstract]`
8. *Territory capture by competition* — Petri Dish NCA (attack/defence channels, growth loss). [PD-NCA](https://pub.sakana.ai/pdnca) `[abstract]`

**D. How does it heal?**
1. *Damage during training widens the target's basin of attraction* — regenerating NCA. [Distill](https://distill.pub/2020/growing-ca/) `[page]`
2. *Persistence training alone gives partial regeneration for free* — NCA. [Distill](https://distill.pub/2020/growing-ca/) `[page]`; but grow-only models drift ([arXiv:2609.36797](https://arxiv.org/html/2609.36797) `[abstract]`)
3. *Evolve the shape, then train regeneration by gradient descent* — soft robots regain over 80% of function. [GPEM 2022](https://link.springer.com/article/10.1007/s10710-022-09433-z) `[abstract]`
4. *Re-differentiation and local recipe transmission* — Morphogenetic Swarm Chemistry self-repair. [arXiv:2409.01469](https://arxiv.org/html/2409.01469v1) `[page]`
5. *Network remodelling: paths bifurcate to keep connectivity, lacunae contract* — Physarum model. [Jones 2010 record](https://uwe-repository.worktribe.com/output/980579/characteristics-of-pattern-formation-and-evolution-in-approximations-of-physarum-transport-networks) `[abstract]`
6. *Intrinsic soliton resilience, selected for by robustness tests* — sensorimotor Lenia (robustness ≥ 0.95 under obstacles, noise, asynchrony). [Science Advances 2025](https://www.science.org/doi/10.1126/sciadv.adp0834) `[page]`
7. *A stored, rewritable target pattern that tissue reads* — bioelectric pattern memory; bioelectric-code NCA. [Animal Cognition 2023](https://link.springer.com/article/10.1007/s10071-023-01780-3) `[page]`; [IEEE 2025](https://ieeexplore.ieee.org/document/11018651) `[abstract]`
8. *Fully discrete circuit that tolerates dead cells and repairs when they return* — DiffLogic CA. [article](https://google-research.github.io/self-organising-systems/difflogic-ca/) `[page]`

**E. How does it move?**
1. *Asymmetric soliton as a travelling wave; analytic glider condition* — Lenia; Glider Equation. [arXiv:2508.04167](https://arxiv.org/abs/2508.04167) `[abstract]`
2. *Movement shaped by curriculum + diversity search + gradient descent, with obstacle avoidance* — sensorimotor Lenia. [Science Advances 2025](https://www.science.org/doi/10.1126/sciadv.adp0834) `[page]`
3. *Non-reciprocal forces: one species chases, the other flees* — Particle Life. [GeoPatternLab](https://geopatternlab.com/tools/particle-life) `[secondary]`; physics framing [Marchetti 2024](https://boulderschool.yale.edu/sites/default/files/files/BSS2024/Boulder_2024_Lecture_Notes_Marchetti1.pdf) `[abstract]`
4. *Self-propulsion with neighbour alignment* — Vicsek. [PRL 1995](https://journals.aps.org/prl/abstract/10.1103/PhysRevLett.75.1226) `[abstract]`
5. *Greedy local energy descent producing rotors and gliders* — Particle Lenia. [article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]`
6. *Moving spots and travelling localised waves in PDEs* — Gray-Scott alpha class; complex Swift-Hohenberg. [mrob.com explorer](http://www.mrob.com/pub/comp/xmorphia/ogl/index.html) `[page]`; [Chaos 2026](https://pubs.aip.org/aip/cha/article/36/7/073128/3398710/Localized-dynamic-patterns-in-the-complex-cubic) `[abstract]`
7. *Evolved controller on an elastic body in a fluid* — Microcosmos. [release post](https://alife.institute/en/blog/microcosmos-release) `[page]`
8. *External steering by a learned agent applying small local perturbations* — CARL. [arXiv:2608.26116](https://arxiv.org/html/2608.26116v2) `[abstract]`
9. *Cilia-driven motion whose type follows body shape* — anthrobots. [Advanced Science 2023/24](https://advanced.onlinelibrary.wiley.com/doi/10.1002/advs.202303575?af=R) `[abstract]`

**F. How do several species share one world?**
1. *Parameters carried by matter with a mixing rule and mutation* — Flow-Lenia. [arXiv:2212.07906](https://arxiv.org/html/2212.07906) `[page]`
2. *Parameters carried by particles / types* — Particle Lenia (possible), Swarm Chemistry, Particle Life. [article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]`; [arXiv:2409.01469](https://arxiv.org/html/2409.01469v1) `[page]`
3. *One network per agent or per cell, inherited with mutation* — Biomaker CA, self-replicating NCA. [arXiv:2307.09320](https://arxiv.org/html/2307.09320) `[page]`; [PMC13705881](https://pmc.ncbi.nlm.nih.gov/articles/PMC13705881) `[abstract]`
4. *Several networks learning online against each other* — Petri Dish NCA. [PD-NCA](https://pub.sakana.ai/pdnca) `[abstract]`

**G. Cost and browser readiness (what was actually reported)**

| Substrate | Reported cost / scale | Browser evidence |
|---|---|---|
| Lenia | fragment-shader convolution, no FFT | WebGL2 single-file port — [README](https://github.com/AtsuyaTsuchida/lenia-webgl) `[secondary]`; WebGPU library with Lenia, Gray-Scott and NCA — [automata README](https://github.com/cazala/automata) `[secondary]` |
| Flow-Lenia | 255 µs/step, 128x128, 10 kernels, Tesla T4 (JAX); ecosystem runs 512-1024 grids, up to 5x10^5 steps — [arXiv:2212.07906](https://arxiv.org/html/2212.07906), [arXiv:2505.15998v4](https://arxiv.org/html/2505.15998v4) `[page]` | none found |
| Particle Lenia | 200 particles in the reference example; all-pairs sums — [article](https://google-research.github.io/self-organising-systems/particle-lenia) `[page]` | interactive browser demo at znah.net/lenia (named in the article; not opened) |
| NCA | ~8k parameters, 16 channels, 64x64 training grid — [Distill](https://distill.pub/2020/growing-ca/) `[page]` | Distill interactive demo; trainable Growing NCA in WebGPU — [automata README](https://github.com/cazala/automata) `[secondary]`; online-learning multi-species NCA in TensorFlow.js/WebGL — [Digital Ecosystems](https://pub.sakana.ai/digital-ecosystem/paper/paper.pdf) `[abstract]` |
| Particle Life | uniform grid neighbour search on GPU, up to 8 species — [primordia README](https://github.com/skulitom/primordia) `[secondary]` | browser tools exist — [GeoPatternLab](https://geopatternlab.com/tools/particle-life) `[secondary]` |
| PPS | 250x250 space at 0.08 p/su (about 5,000 particles), 100,000 steps — [Sci. Rep.](https://www.nature.com/articles/srep37969) `[page]` | offered in the same browser tool — [GeoPatternLab](https://geopatternlab.com/tools/particle-life) `[secondary]` |
| Physarum | millions of agents; 3-5 million at 1080p natively — [physarum README](https://github.com/KarstenSiemer/physarum-slime-mold), [primordia README](https://github.com/skulitom/primordia) `[secondary]` | WebGPU compute with WebGL2 fallback |
| Gray-Scott | 128² to 1024² float textures; 512² live — [lab README](https://github.com/designdelulu/gray-scott-reaction-lab) `[secondary]`, [evoluteur](https://evoluteur.github.io/reaction-diffusion) `[page]` | WebGL / WebGL2, Canvas fallback |
| Filaments in fluid | linear in particle count to 500,000 (JAX) — [Microcosmos](https://alife.institute/en/blog/microcosmos-release) `[page]` | live WebGPU demo |

All repositories in this table: licence unverified (no licence file opened).

### Inferences
- The five questions are not independent: conserved matter (Flow-Lenia, particles) makes "hold together" and "grow" trade off against the environment (a body grows only by taking matter), which is what creates feeding and competition; non-conserved substrates (Lenia, NCA, Gray-Scott) need an explicit resource or overcrowding rule to get the same ecology.
- Healing splits cleanly into "trained in" (NCA), "selected for" (Lenia, swarm), and "structural" (Physarum network redundancy, pattern-memory layer); a guideline fork can offer one of each.
- Movement splits into "intrinsic asymmetry of the body", "interaction asymmetry between types", and "controller on a body"; only the last needs a separate control substrate.
- For a browser-first build, the least risky ordering by evidence found is: Gray-Scott and Physarum (many mature WebGL/WebGPU ports), Particle Life and Lenia (several ports), NCA inference (ports exist; training in-browser demonstrated in 2026), Flow-Lenia with parameter embedding (no port found).

### Gaps
- The cost column mixes author-reported benchmarks with README claims from repositories I did not run; none of the browser figures were measured by me.
- I did not verify frame rates for any browser implementation.
- "Division" as a separate design question (beyond growth) has fewer than three *mechanistically analysed* answers in what I read: Gray-Scott spot splitting, PPS cell division, Evolutionary Swarm Chemistry fission, and Lenia self-replication are all reported, but only PPS gives a quantified condition (density threshold).
- Differential growth and goal-guided NCA would add further answers to C and E, but I could not source them in this session (see sections 2 and 4).
