# Composition of mechanisms from reusable digital building blocks

Notes compiled 2026-12-23. **How each source was read** is marked on every line:

- **[E]** = I read only the abstract or the excerpts returned by the search tool this session (not the full paper).
- **[P]** = I fetched the page itself this session and read substantial parts (still excerpts, not cover-to-cover).
- **[M]** = stated from background knowledge; the page was *not* opened this session. Treat as unverified until checked. URLs on [M] lines are the canonical ones as I recall them.

No full paper was read end to end. Years are publication years (search-tool "publish dates" that were crawl dates have been ignored). **Repository licences: I opened no licence file this session, so every repository named below (OpenELM, ShinkaEvolve, HGM, PolySkill, OpenEvolve, VeriWasm, GenProg, CodeCity) has an UNVERIFIED licence.**

---

## 1. Genetic programming and its modular forms (Koza GP/ADFs, Cartesian GP, linear GP, PushGP, grammatical evolution, tangled program graphs, GRN models, neuroevolution modules); building-block reuse and bloat

### Takeaway
Classic GP offers at least six distinct answers to "what is a block and how is it reused" (subtree, ADF, CGP node/module, register instruction, Push stack instruction, team-of-programs), but reuse has to be engineered or emerges only under specific pressures; bloat is representation-dependent (strong in trees, absent in CGP for reasons still unexplained). The most scaled demonstrations of emergent hierarchical modularity are tangled program graphs (Atari, ViZDoom) and genetic improvement of real code (50 000-line and multi-million-line programs), not open-ended synthesis from scratch.

### Cited Findings

**Tree GP and automatically defined functions (ADFs)**
- Koza showed the usefulness of automatically defined functions in tree GP; Walker and Miller built the CGP equivalent ("modules") that are captured or destroyed by mutation operators (2020 review) [E] — [Miller, "Cartesian genetic programming: its status and future", GPEM 2020](https://link.springer.com/article/10.1007/s10710-019-09360-6)
- Modular CGP "evolves solutions up to 20 times quicker than the original non-modular method" on even-parity problems, with a larger speed-up on larger problems; evolved modules were often lower-order parity functions (2004) [E] — [Walker & Miller, EuroGP 2004](https://link.springer.com/chapter/10.1007/978-3-540-24650-3_17)

**Cartesian GP (graph of nodes with redundant genes)**
- CGP represents programs as graphs and "includes explicitly redundant genes which are well-known to assist in effective evolutionary search" (2020) [E] — [Miller 2020](https://link.springer.com/article/10.1007/s10710-019-09360-6)
- CGP does not suffer from bloat; both proposed explanations (neutral genetic drift, length bias) "have been disproved" and "the cause of lack of bloat in CGP is still an open question" (2020) [E] — [Miller 2020](https://link.springer.com/article/10.1007/s10710-019-09360-6)
- On Boolean problems CGP genomes are "highly inactive, very redundant"; on some problems "less than 1% of the genome was actually required to encode the evolved solution" (2015) [E] — [Goldman & Punch, IEEE TEVC 2015](https://dl.acm.org/doi/10.1109/TEVC.2014.2324539)

**Linear GP (register-machine instruction sequences)**
- LGP evolves "sequences of imperative instructions"; it differs from tree GP by its graph-based data flow and by "structurally noneffective code" (introns) that can be detected and skipped at run time to speed up fitness evaluation (thesis, 2004/2005) [E] — [Brameier, "On Linear Genetic Programming", TU Dortmund](https://eldorado.tu-dortmund.de/server/api/core/bitstreams/9d60e7bc-b8eb-477d-98c7-92eae778e391/content)
- "Linear genetic programs may not grow if all neutral variation effects are rejected and if the variation step size is minimum" — i.e. neutral variation is the measured driver of intron growth; noneffective code also protects useful code from disruption [E] — [Brameier thesis](https://eldorado.tu-dortmund.de/server/api/core/bitstreams/9d60e7bc-b8eb-477d-98c7-92eae778e391/content)

**Bloat in trees**
- Bloat = "program growth without (significant) return in terms of fitness" (definition quoted in the CGP review) [E] — [Miller 2020](https://link.springer.com/article/10.1007/s10710-019-09360-6)
- Deep GP trees are robust: most mutations have little or no fitness effect because disruption fails to propagate to the root; bloat continues as long as even about one tree per generation has its fitness changed, and was observed to trees of more than 64 million nodes with a population of 48 (2022) [E] — [Langdon, "Deep Genetic Programming Trees Are Robust", ACM TELO 2022](https://dl.acm.org/doi/full/10.1145/3539738)

**Grammatical evolution (grammar as the interface)**
- GE uses "a variable length linear genome to govern how a Backus Naur Form grammar definition is mapped to a program", so programs in an arbitrary language can be evolved (1998) [E] — [Ryan, Collins & O'Neill, EuroGP 1998](https://link.springer.com/chapter/10.1007/BFb0055930)
- Adding domain knowledge to the grammar and fitness function, plus novelty search, improved GE accuracy on a majority of 21 program-synthesis benchmark problems (2019) [E] — [Hemberg, Kelly & O'Reilly, GECCO 2019](https://dl.acm.org/doi/10.1145/3321707.3321865)

**Push / PushGP / autoconstructive evolution (typed stacks as the interface)**
- Push is "a programming language designed for the expression of evolving programs"; PushGP evolves Push programs, while Pushpop is an "autoconstructive evolution" system that "evolves Push programs ... while simultaneously evolving its own evolutionary mechanisms" (2002) [E] — [Spector & Robinson, GPEM 2002](https://link.springer.com/article/10.1023/A:1014538503543)
- Autoconstructive evolution: "intergenerational variation is accomplished by the evolving programs themselves"; it "simultaneously searches both heuristic and solution space" (2012) [E] — [Harrington, Spector et al., GECCO 2012](http://faculty.hampshire.edu/lspector/pubs/p75.pdf)
- UMAD (uniform mutation by addition and deletion) on linear Push genomes, with high addition/deletion rates and no crossover, "equals or outperforms" all compared operators on program-synthesis benchmarks (2018) [E] — [Helmuth, McPhee & Spector, GECCO 2018](https://portal.acm.org/doi/10.1145/3205455.3205603)
- Two platform-independent modularity metrics for evolved programs, **reuse** and **repetition**, are computed from execution traces (demonstrated on PushGP) (2019) [E] — [Saini & Spector, GECCO Companion 2019](https://dl.acm.org/doi/10.1145/3319619.3326908)
- Code Building GP uses host-language reflection and first-class specifications to evolve a computational graph over non-primitive, polymorphic types that can be translated to host source code (2020) [E] — [Pantridge & Spector, GECCO 2020](https://portal.acm.org/doi/10.1145/3377930.3390239)
- PSB2: 25 harder general program-synthesis problems; PushGP results show the increased difficulty and "plenty of room for improvement" (2021) [E] — [Helmuth & Kelly, GECCO 2021](https://dl.acm.org/doi/10.1145/3449639.3459285)
- Lexicase selection (select parents by filtering on test cases in random order) is "a widely used parent selection algorithm in genetic programming"; computing exact selection probabilities is NP-hard (2023) [E] — [Ding, Pantridge & Spector, GECCO 2023](https://dl.acm.org/doi/10.1145/3583131.3590375)

**Tangled program graphs (programs are modules; teams become nodes)**
- TPG generalises coevolved teams of programs into "a complete framework for organizing multiple teams into arbitrarily deep/wide structures through a process of continuous evolution"; "more complex topologies can naturally emerge as soon as they perform better than simpler solutions"; benchmarked on 20 Atari (ALE) games (2017) [E] — [Kelly & Heywood, EuroGP 2017](https://web.cs.dal.ca/~mheywood/OpenAccess/open-kelly17a.pdf)
- "Modularity rarely forms the central theme of an artificial approach to evolution"; in TPG "programs are modules", and both teams and graphs of teams "appear in an emergent process"; with indexed memory TPG solved multi-task recursive forecasting and visual navigation in two ViZDoom levels (2021) [E] — [Kelly, Smith, Heywood & Banzhaf, ACM TELO 2021](https://dl.acm.org/doi/10.1145/3468857)

**Genetic improvement (blocks = statements of an existing real program)**
- GenProg represents candidate repairs as sequences of edits (insert, delete, move existing code) to source; fitness = existing test suites; minimised by delta debugging. Reported on 16 programs totalling 1.25 M lines of C in 357 s on average (2012) [E] — [Le Goues et al., IEEE TSE 2012](http://ieeexplore.ieee.org/document/6035728)
- GenProg "repaired 55 out of 105 bugs for $8 each" across programs totalling over 5 million lines with over 10 000 test cases (project page, secondary to the ICSE 2012 paper) [E] — [GenProg project page](https://squareslab.github.io/genprog-code)
- GISMOE evolved a version of Bowtie2 (50 000 lines of C++) that is on average 70 times faster and functionally at least as good, by restricting search to 2 744 executed lines (2015) [E] — [Langdon & Harman, IEEE TEVC 2015](http://www0.cs.ucl.ac.uk/staff/w.langdon/ftp/papers/Langdon_2013_ieeeTEC.pdf)

**Newest (2026) modular GP claim — treat with caution**
- ECO-GP: reusable modules "emerge from recurrent program behaviour and subsequently undergo autonomous birth, duplication, mutation, specialization, recombination, merging, competition, and extinction"; reports macro synthesis score 0.487 vs 0.441 for an LLM-assisted evolutionary baseline and 0.162 for PushGP after 2.84 million evaluations; final programs average 163.4 AST nodes and 61 modules. **Non-peer-reviewed Research Square preprint posted December 2026; single source.** [E] — [ECO-GP preprint](https://assets-eu.researchsquare.com/files/rs-12064465/v1_covered_f588a601-6970-41e9-b182-536a516175c4.pdf?c=1797973264)

**Digital-organism evidence on building blocks (Avida)**
- Complex logic functions "evolved by building on simpler functions that had evolved earlier, provided that these were also selectively favoured. However, no particular intermediate stage was essential"; some deleterious mutations served as stepping stones (2003) [E] — [Lenski, Ofria, Pennock & Adami, Nature 2003](https://www.nature.com/articles/nature01568)
- In the case-study lineage EQU first appeared at step 111 (103 single, 6 double, 2 triple mutations) [E] — [author PDF](https://www.cse.msu.edu/~ofria/pubs/2003LenskiEtAl.pdf)
- Secondary summary (lecture slides): the only logic primitive is NAND; with all simpler functions rewarded 46% of populations found EQU, with none rewarded 0% [E, secondary] — [lecture slides on Lenski et al.](http://doursat.free.fr/docs/CS790R_S05/CS790R_S05_Avida.pdf)

### Inferences
- Six published block/interface pairs from GP alone: (a) subtree with closure over one type (Koza); (b) ADF with fixed arity; (c) CGP node addressed by index, plus captured module; (d) register instruction over shared registers (LGP); (e) Push instruction over typed stacks, where any sequence is a valid program; (f) TPG program that bids for an action or a pointer to another team.
- Representations in which *every* genome is executable (Push, LGP, CGP, BFF tapes) remove the "syntactic validity" filter and let variation be simple; representations with grammar or types (GE, CBGP) buy validity at the price of a designed interface.
- The Avida and Arthur–Polak results (section 5) agree: complex functions appear only when intermediate functions are *themselves rewarded*. A level-upon-level design needs a reward (or "need") at every level.
- Inactive/neutral code is not pure waste: CGP's redundancy and LGP's introns are reported as aiding search or protecting code, so a design should decide deliberately whether to prune or keep dormant material.

### Gaps
- Gene regulatory network models in GP and HyperNEAT/CPPN-style modular neuroevolution: my search returned nothing usable; no source was read. [M]: Banzhaf's artificial regulatory network work and Stanley's CPPN/HyperNEAT exist but are uncited here.
- Koza's own ADF results (Genetic Programming II, 1994) were not opened; only the CGP review's statement about them was read.
- No source read quantifies how often GP crossover actually preserves "building blocks" (the schema/building-block hypothesis debate).
- PushGP success rates on PSB2 were not extracted (abstract only).

---

## 2. Library learning and program synthesis (DreamCoder, Stitch, LILO, follow-ups): abstraction and compression as the route to higher-level blocks

### Takeaway
Library learning closes a level by *compression*: find the sub-expression whose extraction as a named function most shortens a corpus of solved programs, add it to the language, and search again in the enlarged language. DreamCoder established the loop, Stitch made the compression step 3–4 orders of magnitude faster, LILO added LLM proposals and natural-language naming, and 2024–2026 agent work recasts the same loop as "skill" create / merge / improve with execution-verified reuse.

### Cited Findings
- DreamCoder takes a corpus of synthesis problems and "automatically derives a library of program components and a neural search policy"; the two "bootstrap each other iteratively through a variant of 'wake-sleep'"; a refactoring algorithm "based on E-graph matching identifies common sub-components across synthesized programs, building a progressively deepening library of abstractions" (2021) [E] — [Ellis et al., PLDI 2021](https://dl.acm.org/doi/10.1145/3453483.3454080)
- Journal version: DreamCoder "builds expertise by creating domain-specific programming languages ... together with neural networks to guide the search"; the wake–sleep algorithm "alternately extends the language with new symbolic abstractions and trains the neural network on imagined and replayed problems" (2023) [E] — [Ellis et al., Phil. Trans. R. Soc. A 2023](https://royalsocietypublishing.org/rsta/article/381/2251/20220050/112456/DreamCoder-growing-generalizable-interpretable)
- Stitch ("corpus-guided top-down synthesis") builds abstractions from DSL primitives using syntactic pattern matching to prune; it is "3-4 orders of magnitude faster and uses 2 orders of magnitude less memory" than DreamCoder's library learner "while maintaining comparable or better library quality (as measured by compressivity)" (2023) [E] — [Bowers et al., POPL 2023](https://dl.acm.org/doi/10.1145/3571234)
- LILO "iteratively synthesizes, compresses, and documents code"; it combines LLM-guided synthesis with Stitch compression and an AutoDoc step that "infers natural language names and docstrings"; "AutoDoc boosts performance by helping LILO's synthesizer to interpret and deploy learned abstractions" (ICLR 2024; arXiv 2023) [E] — [Grand et al., ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/819cebb05f993840e8a52d7564c5c282-Paper-Conference.pdf)
- ReGAL learns "a library of reusable functions via code refactorization, i.e., restructuring code without changing its execution output", "iteratively verifying and refining its abstractions via execution" (2024) [E] — [Stengel-Eskin, Prasad & Bansal, ICML 2024](https://proceedings.mlr.press/v235/stengel-eskin24a.html)
- Library components can be extracted from the neural search policy itself ("decompiling" its amortised knowledge) instead of from the solution corpus (2024) [E] — [Palmarini, Lucas & Siddharth, ICML 2024](https://proceedings.mlr.press/v235/palmarini24a.html)
- Voyager: "an ever-growing skill library of executable code for storing and retrieving complex behaviors", fed by an automatic curriculum and an iterative prompting loop using "environment feedback, execution errors, and self-verification" (2023) [E] — [Wang et al., arXiv 2305.16291](https://arxiv.org/abs/2305.16291)
- PolySkill separates a skill's abstract goal from its concrete implementation (polymorphism: first induce an abstract class such as `AbstractShoppingSite`); prior methods showed skill reusability below 18% on unseen websites versus 31% for PolySkill; skill reuse improved 1.7x on seen sites (ICLR 2026) [E] — [PolySkill, ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/e350897ed832f9cad6f2e223e7acad6d-Paper-Conference.pdf)
- SkillComposer decomposes skill construction into **create** (extract from trajectories), **merge** (consolidate similar skills: generalisation) and **improve** (refine: specification); it names the tension that "a skill tailored to the specific task fails to transfer, while the abstracted skill often provides insufficient guidance"; a 4B model improved a 27B executor by up to +4.5 points on agent tasks (2026) [E] — [SkillComposer, Findings of EMNLP 2026](https://aclanthology.org/2026.findings-emnlp.759.pdf)
- gskill learns repository-specific natural-language skill documents by generating verifiable tasks from the repository and refining the documents in an evolutionary loop; skills learned with a small agent transferred to stronger agents (one repository: 79.3% to 100.0% pass rate, task time 173 s to 130 s) (2026) [E] — [gskill, ACM Conf. on AI and Agentic Systems 2026](https://dl.acm.org/doi/10.1145/3786335.3813196)

### Inferences
- Four distinct published "level-closing" criteria: (1) minimum description length of the solved corpus (DreamCoder, Stitch); (2) compression plus a human-readable name and docstring (LILO); (3) behaviour-preserving refactoring verified by re-execution (ReGAL); (4) self-verified task success, then storage under a retrievable description (Voyager, PolySkill).
- LILO's AutoDoc result implies that *naming* is part of the interface when the proposer is a language model: an unnamed abstraction is harder for the proposer to redeploy.
- The specification/generalisation tension (SkillComposer) and the under-18% reuse figure (PolySkill) show that storing a block is not the same as its being reused; reuse rate should be measured directly.

### Gaps
- Domain scale: I did not extract the sizes of the DreamCoder/Stitch/LILO benchmark domains or how many library levels deep the learned abstractions go.
- I found no source showing a library-learning system sustaining growth over an unbounded sequence of levels; all are evaluated on fixed corpora.
- Voyager's exact Minecraft milestones were not re-read this session.

---

## 3. Large language models as proposers and mutators (ELM, FunSearch, AlphaEvolve, DGM, AI Scientist, OpenELM, LLM-QD, Voyager, ADAS, 2025–2026 follow-ups); limits and critiques

### Takeaway
The dominant 2023–2026 recipe is: an LLM proposes edits to whole programs, a deterministic sandboxed evaluator scores them, and an archive (islands, MAP-Elites grid, or a tree of agents) supplies parents. It has produced real results (new mathematical bounds, a 48-multiplication 4x4 matrix algorithm, coding agents rising from 20% to 50% on SWE-bench), but 2026 critiques show that simple baselines match the elaborate pipelines, that rankings flip with budget, and that about 30% of added lines are re-introductions of deleted lines — and none of these systems builds an explicit, growing library of sub-blocks; reuse happens implicitly through parents in the prompt.

### Cited Findings

**Foundational systems**
- ELM: code LLMs "can vastly improve the effectiveness of mutation operators applied to programs in genetic programming" because they approximate changes humans would make; ELM + MAP-Elites generated "hundreds of thousands of functional examples of Python programs that output working ambulating robots in the Sodarace domain", which then bootstrapped a new conditional model (2022) [E] — [Lehman et al., arXiv 2206.08896](https://arxiv.org/abs/2206.08896)
- OpenELM library: supports MAP-Elites, CVT-MAP-Elites and Deep Grid MAP-Elites plus a simple GA baseline; operators are prompt-based mutation, diff models, and LLM crossover (repository README; **licence file not opened — unverified**) [E] — [CarperAI/OpenELM](https://github.com/CarperAI/OpenELM)
- QDAIF: an evolutionary algorithm "applies LMs to both generate variation and evaluate the quality and diversity of candidate text"; covers more of the search space with high-quality samples than non-QD controls in creative writing (ICLR 2024) [E] — [Bradley et al., ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/5b9bef4eae0f574cedbf9f4bf29d8ae7-Paper-Conference.pdf)
- FunSearch pairs "a pretrained LLM with a systematic evaluator". Programs that "did not execute within the imposed time and memory limits, or produced invalid outputs" are discarded; the rest go to a programs database organised as an **islands model** to preserve diversity; weak islands are periodically reset from better ones; sampling and evaluation are distributed; "a sandbox for safely executing generated code" was used; no fine-tuning is needed (2023) [P] — [Romera-Paredes et al., Nature 2023](https://www.nature.com/articles/s41586-023-06924-6)
- FunSearch's own statement of GP's limit: "the components of the evolved heuristic must be manually defined by the user and often need to be tailored to a specific problem" [P] — [Nature 2023](https://www.nature.com/articles/s41586-023-06924-6)
- AlphaEvolve: "an autonomous pipeline of LLMs, whose task is to improve an algorithm by making direct changes to the code", "continuously receiving feedback from one or more evaluators"; found a procedure to multiply two 4x4 complex-valued matrices with 48 scalar multiplications, "the first improvement, after 56 years, over Strassen's algorithm in this setting" (white paper, 2025) [E] — [Novikov et al., arXiv 2506.13131](https://arxiv.org/abs/2506.13131)
- AlphaEvolve at scale: on 67 problems across analysis, combinatorics, geometry and number theory it "rediscovered the best known solutions in most cases and improved on them in several", and sometimes generalised finite results into a formula valid for all inputs (2026 journal version) [E] — [PNAS 2026](https://www.pnas.org/doi/10.1073/pnas.2536158123)

**Self-improving agent archives**
- ADAS / Meta Agent Search: "a meta agent iteratively programs interesting new agents based on an ever-growing archive of previous discoveries" (2024) [E] — [Hu, Lu & Clune, arXiv 2408.08435](https://arxiv.org/abs/2408.08435)
- Darwin Gödel Machine: "iteratively modifies its own code ... and empirically validates each change using coding benchmarks"; "grows an archive of generated coding agents" forming "a growing tree of diverse, high-quality agents"; SWE-bench 20.0% to 50.0%, Polyglot 14.2% to 30.7%; "All experiments were done with safety precautions (e.g., sandboxing, human oversight)" (arXiv 2025; ICLR 2026) [E] — [Zhang et al., arXiv 2505.22954](https://arxiv.org/abs/2505.22954); [ICLR 2026 PDF](https://proceedings.iclr.cc/paper_files/paper/2026/file/aa5f5e6eb6f613ec412f1d948dfa21a5-Paper-Conference.pdf)
- Huxley–Gödel Machine: identifies a "Metaproductivity-Performance Mismatch" (an agent's benchmark score does not predict its potential to produce better descendants); proposes clade metaproductivity (aggregate the performance of an agent's *descendants*) and Thompson sampling over the tree of self-modifications; outperforms DGM and SICA with fewer CPU hours (ICLR 2026; **repository licence unverified**) [E] — [HGM, ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/821d20219c2f14850af1b5220f0ed13f-Paper-Conference.pdf)
- The AI Scientist: generates ideas, writes code, runs experiments, writes the manuscript and reviews it; one generated manuscript "passed the first round of peer review for a workshop of a top-tier machine learning conference. The workshop had an acceptance rate of 70%" (Nature 2026) [E] — [Nature 2026](https://www.nature.com/articles/s41586-026-10265-5)
- AI Scientist-v2 removes human-authored code templates and uses "progressive agentic tree-search"; three manuscripts were submitted to an ICLR workshop and one exceeded the average human acceptance threshold (2025) [E] — [arXiv 2504.08066](https://arxiv.org/abs/2504.08066)

**2025–2026 follow-ups**
- ShinkaEvolve: three additions — parent sampling balancing exploration/exploitation, **code-novelty rejection sampling**, and a **bandit-based LLM ensemble**; new state-of-the-art circle packing "using only 150 samples" (ICLR 2026; **licence unverified**) [E] — [ShinkaEvolve, ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/7886b9bafe76c52fd568db10ff9772df-Paper-Conference.pdf)
- ThetaEvolve: a single LLM, a large program database, batch sampling, "lazy penalties to discourage stagnant outputs", and optional test-time reinforcement learning; first to let a small open model (an 8B distilled model) reach new best-known bounds on two AlphaEvolve problems (2026) [E] — [ThetaEvolve, PMLR v306](https://proceedings.mlr.press/v306/wang26ha.html)
- Digital Red Queen: an LLM evolves Core War "warriors" (assembly-like Redcode) where each round's warrior must defeat all previous ones; yields "increasingly general" strategies and convergent evolution across implementations (2026) [E] — [Kumar et al., arXiv 2601.03335](https://arxiv.org/html/2601.03335); [project page](https://sakana.ai/drq)
- Survey: LLM-guided evolutionary search is reviewed along population design, prompt builder, model selection, evaluation design and exploration–exploitation control (**preprints.org, not peer-reviewed**, 2026) [E] — [survey preprint](https://www.preprints.org/manuscript/202610.1122)

**Critiques and limits**
- "Simple Baselines are Competitive with Code Evolution": two simple baselines "match or outperform existing methods across all domains"; for mathematical bounds "the search space matters far more than the exact search algorithm"; domain knowledge in prompts can inflate apparent sample efficiency; for agent-scaffold design, high-variance evaluations lead "all automated search methods" to pick scaffolds worse than a simple majority vote (2026) [E] — [arXiv 2602.16805](https://arxiv.org/html/2602.16805)
- "What Do Evolutionary Coding Agents Evolve?": across four frameworks and 16 tasks, "most score gains come from a small subset" of nine edit types, and "about 30% of code lines added during search are byte-identical re-introductions of previously-deleted lines, present throughout nearly every run" (2026) [E] — [arXiv 2605.20086](https://arxiv.org/html/2605.20086)
- "Evolution or Illusion?": the best split of a fixed budget between seeds (width) and iterations (depth) "changes with the strategy, the task, and the total budget", and method rankings change with budget; "on one task the strategy that looks worst at one seed is best at forty seeds" (2026) [E] — [arXiv 2609.19799](https://arxiv.org/html/2609.19799)
- OpenEvolve on combinatorial bijections (two known, one open problem): "finding novel, research-level bijections remains a challenging task for current frontier systems" (2026) [E] — [Jenne et al., PMLR v334](https://proceedings.mlr.press/v334/jenne26a.html)
- ThetaEvolve's framing of AlphaEvolve's limits: closed-source, relies on ensembles of frontier LLMs, and is "a pure inference system" whose models "cannot internalize the evolving strategies" [E] — [PMLR v306](https://proceedings.mlr.press/v306/wang26ha.html)

### Inferences
- Published answers to "who proposes": a code LLM mutating one parent (ELM); an LLM shown several ranked parents and asked for the next version (FunSearch); an LLM ensemble emitting diffs to a whole codebase (AlphaEvolve, ShinkaEvolve); a meta-agent writing a new agent (ADAS); the agent editing itself (DGM, HGM); a bandit choosing which LLM proposes (ShinkaEvolve).
- Published answers to "what decides viability": deterministic evaluator with time/memory limits (FunSearch); a cascade of evaluators (AlphaEvolve); benchmark pass rate (DGM); descendants' aggregate performance (HGM); an LLM judge for quality and diversity (QDAIF); all-previous-opponents tournament (DRQ); automated reviewer (AI Scientist).
- None of these systems extracts sub-blocks into a named library; the "next level" is the improved whole program re-entering the archive. Combining an AlphaEvolve-style loop with Stitch/LILO-style compression appears to be an unfilled gap (I found no paper doing exactly this at scale).
- The 30% re-introduction finding suggests a cheap guard: hash every line or block ever deleted and flag re-additions, or keep a tabu list.
- The HGM mismatch generalises: selecting building blocks by immediate score can discard blocks whose value is in what they enable. This is the same lesson as Lenski's deleterious stepping stones.

### Gaps
- I did not locate a dedicated independent replication or critique paper of The AI Scientist; only a survey that classifies it was returned. [M]: independent evaluations reporting experiment failures and weak novelty checks exist (2025) but were not retrieved.
- AlphaEvolve's internal details (evaluation cascade, MAP-Elites/island hybrid database, sandbox) were read only at abstract level this session.
- Token/compute cost per discovered improvement is rarely reported in the abstracts I read; no comparable figure across systems.
- Promptbreeder, Eureka, EvoPrompt and OMNI-EPIC were not retrieved; [M] Hughes et al. 2024, "Open-Endedness is Essential for Artificial Superhuman Intelligence" (arXiv 2406.04268) not opened.

---

## 4. Artificial chemistries of code and knowledge (AlChemy, combinatory chemistry, BFF, rewriting systems, tuple spaces/blackboards, Gamma/CHAM, membrane computing, organic and amorphous computing)

### Takeaway
Artificial chemistries remove the external proposer and often the external fitness function: blocks collide at random and the *product of their interaction* is the new block. They reliably produce self-replicators and self-maintaining organisations, but the published evidence on climbing further levels is weak — AlChemy's organisations "cannot be easily combined into higher order entities", and a 2026 re-analysis argues BFF's replicators are found as easily by plain random mutation. Coordination models (Linda, blackboards, Gamma, CHAM, P systems) give the engineered counterpart: a shared multiset plus pattern-matched reactions, with membranes for locality.

### Cited Findings

**λ-calculus chemistry (AlChemy)**
- Fontana & Buss's AlChemy (1990s), based on λ-calculus, "demonstrated how simple rules, embedded in a combinatorially large space of possibilities, could yield complex, dynamically stable organizations" (as described in the 2024 revisit) [E] — [Mathis et al., "Return to AlChemy", arXiv 2408.12137](https://arxiv.org/abs/2408.12137)
- Organisation hierarchy: L0 = fixed point dominated by simple copy functions; L1 = self-maintaining sets of more than one expression, obtained when syntactic filters forbid copy actions, robust to perturbation by random expressions; L2 = composites of two or more L1 organisations plus "glue" expressions [P] — [Return to AlChemy, HTML v2](https://arxiv.org/html/2408.12137v2)
- 2024 reproduction: "complex, stable organizations emerge more frequently than previously expected", are "robust against collapse into trivial fixed-points, but ... cannot be easily combined into higher order entities"; across 455 pairs of simulations, coexistence of organisations evolved in different runs "rarely occurs" [P] — [Return to AlChemy, HTML v2](https://arxiv.org/html/2408.12137v2)
- All AlChemy reactions are "catalytic" (A + B -> A + B + C, with a random expression removed); the paper gives a constructive proof that a typed-λ extension can simulate any chemical reaction network [P] — [Return to AlChemy, HTML v2](https://arxiv.org/html/2408.12137v2)
- Steering without an external fitness function: test functions placed *inside* the soup "encode the desired behavior of the target molecules as unit tests" and "output copies of successful functions"; an "amplifier" function was used to synthesise Church addition and successor from simple primitives (2025) [E] — [Prebiotic Functional Programs, arXiv 2509.03534](https://arxiv.org/abs/2509.03534)

**Combinatory-logic chemistry**
- Combinatory Chemistry: an algorithmic artificial chemistry based on combinatory logic, aiming at emerging structures that "(1) preserve themselves in time (2) self-reproduce and (3) tolerate a certain amount of variation when reproducing" (2020) [E] — [Kruszewski & Mikolov, ALIFE 2020](https://direct.mit.edu/isal/article/doi/10.1162/isal_a_00258/98409/Combinatory-Chemistry-Towards-a-Simple-Model-of)

**BFF and "Computational Life" (self-modifying tapes)**
- Setup: a soup of random byte strings of length 64; each step picks two at random, concatenates them (length 128), runs the result as one Brainfuck-family program whose read/write heads sit on the tape itself (so it self-modifies), with an upper bound on steps; then splits and returns both halves [P] — [BFF critique paper, arXiv 2607.01483](https://arxiv.org/html/2607.01483v1); [Agüera y Arcas et al., arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- Result: "when random, non self-replicating programs are placed in an environment lacking any explicit fitness landscape, self-replicators tend to arise", with or without background mutation; stable replicators appear in 40% of 1000 runs within 16 000 epochs (0.024% mutation rate); a case-study replicator emerged at epoch 2354 (2024) [P] — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- Detection metric: "high-order entropy" = Shannon entropy minus normalised Kolmogorov complexity (approximated by compression) [P] — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- Space matters: in a well-mixed soup of size n a replicator takes over at least half in about log n steps; on a 2D grid take-over time is proportional to the side length (sqrt n) [P] — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- Substrate dependence: similar behaviour in Forth, Z80 and 8080 instruction sets; a **counterexample** with SUBLEQ-like languages, where replicators were not observed, apparently because the minimal replicator is much longer [P] — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- 2026 critique: BFF self-replicators can be found "faster" by "a simple 'random walk mutation' process in program space" than by paired soup interaction (time measured in programs seen); capping merger depth/width "merely stops self-replicators from taking over the soup", not from emerging [P] — [arXiv 2607.01483](https://arxiv.org/html/2607.01483v1)
- Related 2026 result in cellular automata: spontaneous self-replicators in the "Outlier" rule are "often composed of multiple disjoint clusters working in coordination", identified by causal-lineage reconstruction [E] — [npj Complexity 2026](https://www.nature.com/articles/s44260-026-00074-2)

**Graph rewriting and interaction nets**
- Interaction nets: "a simple graph rewriting semantics, a complete symmetry between constructors and destructors, a type discipline for deterministic and deadlock-free (microscopic) parallelism" (1990) [E] — [Lafont, POPL 1990](https://dl.acm.org/doi/10.1145/96709.96718)

**Tuple spaces and blackboards (engineered shared media)**
- Linda's generative communication: tuples added to a shared tuple space "exist as named, independent entities until some process chooses to receive them"; three operations `out()`, `in()`, `read()`; a tuple "is equally accessible to all processes within TS, but is bound to none"; a Linda program is "a collection of ordered tuples", some of which contain executable code (1985) [E] — [Gelernter, ACM TOPLAS 1985](https://dl.acm.org/doi/10.1145/2363.2433)
- Hearsay-II: independent knowledge sources read and write hypotheses on a blackboard that "represents intermediate states of problem-solving activity" and "communicates messages ... from one KS that activate other KSs"; the blackboard is "subdivided into a set of information levels" (phrase, word, syllable, ...); a focus-of-control mechanism allocates "limited processing resources first to the most promising incremental actions" (1980) [E] — [Erman, Hayes-Roth, Lesser & Reddy, ACM Computing Surveys 1980](https://mas.cs.umass.edu/Documents/Erman_Hearsay80.pdf)

**Chemical programming and membranes**
- Gamma: "computation can be seen as chemical reactions between data represented as molecules floating in a chemical solution", formalised as "associative, commutative, conditional rewritings of multisets"; the γ-calculus and HOCL make rewrite rules first-class molecules (higher-order chemical programming) (2006 generalisation of the 1980s/90s model) [E] — [Banâtre, Fradet & Radenac, MSCS 2006](https://www.cambridge.org/core/journals/mathematical-structures-in-computer-science/article/abs/generalised-multisets-for-chemical-programming/1DA5F4D3BA88B6746C1836BA223EB633)
- Chemical Abstract Machine: "States of a machine are chemical solutions where floating molecules can interact according to reaction rules. Solutions can be stratified by encapsulating subsolutions within membranes that force reactions to occur locally"; used to give semantics to CCS and a fragment of the π-calculus (1992) [E] — [Berry & Boudol, Theoretical Computer Science 1992](https://www.sciencedirect.com/science/article/pii/030439759290185I)
- P systems: nested membranes inside a skin membrane; objects "can be transformed in other objects, can pass through a membrane, or can dissolve the membrane"; rules apply in parallel with optional priorities; output = number of objects in a designated membrane at halting; cooperative P systems characterise the recursively enumerable sets, and "two membranes suffice" (2000) [E] — [Păun, J. Computer and System Sciences 2000](https://www.sciencedirect.com/science/article/pii/S0022000099916938)
- Membrane computing as hierarchy: "cells may include cells, which again may include cells"; each cell is "an independent computing agent with its own computing program" (2000) [E] — [Păun, Rozenberg & Salomaa, Fundamenta Informaticae 2000](https://journals.sagepub.com/doi/10.3233/FI-2000-41304)

**Amorphous and organic computing**
- Amorphous computing asks "How can prespecified, coherent behavior be engineered from the cooperation of vast numbers of unreliable parts interconnected in unknown, irregular, and time-varying ways?"; the medium is "irregularly placed, asynchronous, locally interacting computing elements", possibly faulty (2000) [E] — [Abelson et al., CACM 2000](https://dl.acm.org/doi/10.1145/332833.332842)
- Organic computing is framed around "the feasibility of controlled emergence" (2004) [E] — [Müller-Schloer, CODES+ISSS 2004](https://dl.acm.org/doi/10.1145/1016720.1016724)

### Inferences
- Published answers to "how do blocks connect" from this family: function application of one λ-term to another (AlChemy); concatenation of two tapes executed as one (BFF); pattern match on a shared multiset (Gamma, Linda); typed ports on graph nodes with one principal port each (interaction nets); passage through a membrane (P systems, CHAM); writing a hypothesis at a level of a blackboard (Hearsay-II).
- Published answers to "who proposes": nobody — random collision (AlChemy, BFF); the scheduler of a focus-of-control mechanism choosing the most promising knowledge source (Hearsay-II); nondeterministic maximal parallel rule application (P systems).
- AlChemy's L0 -> L1 step required *forbidding trivial copying*. A general lesson: a level tends to be captured by the cheapest replicator unless that shortcut is taxed or filtered.
- The 2025 "tests as molecules that emit copies of whatever passes them" result is a way to put selection inside the world rather than outside it; it is directly reusable as a design alternative to an external evaluator.
- BFF's take-over dynamics (log n mixed vs sqrt n spatial) mean spatial structure is a tunable brake on monocultures.
- The SUBLEQ counterexample and the 2026 critique both say the instruction set determines the density of replicators in program space; the interaction scheme matters less for *origin* than for *spread*.

### Gaps
- Chemlambda (Buliga) and HVM/interaction-combinator runtimes: nothing retrieved. [M] Buliga's "chemical concrete machine" (arXiv 1309.6914) is unverified here.
- Tierra (Ray 1991) and its parasites: not retrieved; [M] only.
- Spatial computing as a field (Proto, aggregate programming, field calculus) and autonomic "self-assembling software": not retrieved. [M] Kephart & Chess, "The Vision of Autonomic Computing", IEEE Computer 2003, https://doi.org/10.1109/MC.2003.1160055 — not opened.
- The original Fontana & Buss papers (1994, 1996) and the original Banâtre & Le Métayer Gamma papers were not opened; only later papers describing them.
- No source read shows an artificial chemistry reaching a third reusable level beyond L2-type composites.

---

## 5. Composition theory and common interfaces (dataflow/actors, ECS, applied category theory and operads, Simon, Kauffman, Arthur, Arthur & Polak, modularity and evolvability)

### Takeaway
Theory converges on three claims: (1) hierarchies of stable intermediate assemblies evolve far faster than flat systems (Simon), and in simulation complex functions are reachable *only* via rewarded simpler ones (Arthur & Polak; Lenski); (2) modularity does not appear for free — it needs modularly varying goals or a cost on connections (Kashtan & Alon; Clune et al.), and there is an optimum amount (Frenken & Mendritzki); (3) a formal interface separates *syntax of composition* from *semantics of parts* (operads), which defines "what can be put together" before deciding "what should be".

### Cited Findings

**Simon**
- Complexity "frequently takes the form of hierarchy"; "hierarchic systems will evolve far more quickly than nonhierarchic systems of comparable size"; hierarchic systems can be "decomposed into subsystems in order to analyze their behavior" (1962) [E] — [Simon, Proc. American Philosophical Society 106(6), 1962](https://faculty.sites.iastate.edu/tesfatsi/archive/tesfatsi/ArchitectureOfComplexity.HSimon1962.pdf)

**Arthur & Polak (logic circuits built from earlier circuits)**
- Technology "evolves by constructing new devices and methods from ones that previously exist, and in turn offering these as possible components". Elements are logic circuits; "if a novel combination satisfies one of a set of needs, it is retained as a building block for further combination"; the system "can create complicated technologies (circuits), but only by first creating simpler ones as building blocks" (2006) [E] — [Arthur & Polak, Complexity 11(5), 2006](https://onlinelibrary.wiley.com/doi/10.1002/cplx.20130)
- Results: within 250 000 steps the basic design invented 8-way-xor, 8-way-and, 8-way-or, 3-bitwise-xor, 4-bit-equal, 3-bit-less and a 4-bit adder; "a more streamlined design ... created an 8-bit adder"; runs invent circuits in different orders and not all appear in every run [E] — [SFI working paper 04-12-042](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/25/61/25617f0e-394e-4a2c-9f60-0dedc2557d82/04-12-042.pdf)
- Mechanism (Arthur's own description): the sole primitive is NAND; new circuits are made by "wiring them together randomly"; a match to a listed need is "encapsulate[d] ... as a new technology itself"; about a quarter of a million steps took about 20 hours of machine time; "avalanches of destruction" occur when a superior circuit replaces one and its now-unneeded dependants [E] — [Arthur, explanatory note on the experiment](https://sites.santafe.edu/~wbarthur/Papers/AP_expt_explanation.pdf)
- Secondary description: candidates are scored on how closely they match a need's truth table and how few components they use; cheaper or better circuits supersede older ones. Critique: the need list is fixed and hard to extend, which "creates difficulties for studying settings where more or less every technology might fulfill some need" (2012) [E, secondary] — [ECMS 2012 paper](http://www.scs-europe.net/conf/ecms2012/ecms2012%20accepted%20papers/csm_ECMS_0082.pdf)

**Kauffman NK landscapes**
- NK model: N parts, each contributing fitness depending on itself and K others; K tunes ruggedness "from single-peaked and smooth for K = 0 to fully random for K = N - 1"; rugged landscapes trap populations in small regions (1993) [E; read from an archive.org scan of the book] — [Kauffman, The Origins of Order (scan)](https://dn721802.ca.archive.org/0/items/stuart-a-kauffman-the-origins-of-order-selforganization-and-complexity-in-evolution/stuart-a-kauffman-the-origins-of-order-selforganization-and-complexity-in-evolution.pdf)
- Using a generalised NK model, modularity (subsystems connected via interface standards) is distinguished from decomposability (subsystems fully isolated), and an **optimal level of modularity** that minimises time to global optimisation is derived, including for multi-layer hierarchies with modules within modules (2012) [E] — [Frenken & Mendritzki, J. Evolutionary Economics 2012](https://link.springer.com/article/10.1007/s00191-011-0240-6)

**Modularity and evolvability**
- Evolvability = "the ability of random variations to sometimes produce improvement"; modularity = "a genotype-phenotype map in which there are few pleiotropic effects among characters serving different functions"; it is "expected to improve evolvability by limiting the interference between the adaptation of different functions" (1996) [E] — [Wagner & Altenberg, Evolution 1996](https://onlinelibrary.wiley.com/doi/10.1111/j.1558-5646.1996.tb02339.x)
- Standard evolutionary algorithms under a fixed goal "typically yield nonmodular solutions"; switching between goals that share subgoals ("modularly varying goals") leads to "spontaneous evolution of modular network structure and network motifs", and the networks "rapidly evolve to satisfy each of the different goals" (2005) [E] — [Kashtan & Alon, PNAS 2005](https://www.pnas.org/doi/10.1073/pnas.0503610102)
- Varying goals can "dramatically speed up evolution"; the highest speed-up is under modularly varying goals, and "the harder the problem, the larger the speedup" (2007) [E] — [Kashtan, Noor & Alon, PNAS 2007](https://www.pnas.org/doi/10.1073/pnas.0611630104)
- "Direct selection pressure to reduce the cost of connections between network nodes causes the emergence of modular networks"; performance + connection-cost selection yields networks "significantly more modular and more evolvable" than performance alone (2013) [E] — [Clune, Mouret & Lipson, Proc. R. Soc. B 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC3574393)
- Modularity "arises spontaneously in evolutionary systems in response to variation", with modular separation "logarithmically proportional to the rate of variation" (2002) [E] — [Lipson, Pollack & Suh, Evolution 2002](https://onlinelibrary.wiley.com/doi/abs/10.1111/j.0014-3820.2002.tb01466.x)

**Category-theoretic compositionality**
- Operads "separate complex systems into manageable parts" in three ways: composable modules; "syntactic designs to compose systems are separated from the semantic data that model them"; separate semantic models can be aligned. "The syntax of an operad defines what can be put together, which is a prerequisite to decide what should be put together." Principle of compositionality: "the whole is determined by its parts and their organization", enforced by associativity axioms (2021) [E] — [Foley, Breiner, Subrahmanian & Dusel, Proc. R. Soc. A 2021](https://royalsocietypublishing.org/rsta/article/477/2250/20210099/82376/Operads-for-complex-system-design-specification)
- In an operad "each 'type' ... defines a kind of thing it is able to compose; each 'operation' defines a specific way to compose a number of things of various types into one"; an operad algebra maps types to sets and operations to functions — "operads give the syntax, while their algebras capture ... semantics". Worked example: a network operad whose algebra instantiates a communication link only when two units are within range (2020/2021) [E] — [Baez & Foley, "Operads for Designing Systems of Systems"](https://math.ucr.edu/home/baez/keystones.pdf)
- Seven Sketches: resource theories as monoidal preorders; cospans in FinSet assemble into an operad; operads "encode various sorts of wiring diagram languages and corresponding algebraic structures" (2018) [E] — [Fong & Spivak, arXiv 1803.05316](https://arxiv.org/abs/1803.05316); [PDF](https://dspivak.net/7Sketches.pdf)

**Substrate patterns**
- Entity-Component-System: "interactive elements (Entities) are characterized only by their data (Components). Behaviors are managed by continuously running processes (Systems) which select entities by the Components they possess"; the model "facilitates the handling and reuse of behaviors" (2018/2019) [E] — [Raffaillac & Huot, PACM HCI (EICS) 2019](https://dl.acm.org/doi/10.1145/3331150); [IHM 2018](https://dl.acm.org/doi/10.1145/3286689.3286703)
- Actor model: "Actors and events are the fundamental concepts"; actors interact by one sending a messenger to a target, and the arrival is an event (MIT LCS technical report, 1970s; excerpt only, authorship not confirmed this session) [E] — [MIT-LCS-TR-194](https://publications.csail.mit.edu/lcs/pubs/pdf/MIT-LCS-TR-194.pdf)

### Inferences
- Five published interface styles to offer at the "how do blocks connect" fork: typed ports with wiring diagrams (operads); shared data components queried by systems (ECS); asynchronous messages to addresses (actors); truth-table input/output pins (Arthur & Polak); shared associative space (Linda, section 4).
- Three published ways to *get* modularity rather than assume it: vary goals so that sub-goals recur (Kashtan & Alon); charge for every connection (Clune et al.); impose it by encapsulation on success (Arthur & Polak). They are combinable.
- Arthur & Polak is the closest published prototype of "level upon level": random wiring proposer + need list as viability test + encapsulation as level closure + cost-based supersession. Its documented weakness is the hand-written fixed need list.
- ECS matches "knowledge as matter" well: an object's physical-like properties are components; mechanisms are systems that select by component signature, so a new mechanism composes with old objects without changing them.

### Gaps
- Kauffman's "adjacent possible": no primary source retrieved. [M] only.
- Arthur's book *The Nature of Technology* (2009) was not opened; the SFI note above is his own summary.
- Simon's watchmaker parable numbers (Hora and Tempus, 1000 parts, sub-assemblies of ten, interruption probability) were not re-read; the excerpt covered only the section outline. [M] the parable is in the cited paper.
- Dataflow (Kahn process networks) and a primary Hewitt 1973 citation were not retrieved.
- I found no empirical study connecting operad-style formal interfaces with evolutionary search over compositions.

---

## 6. Knowledge as matter (information foraging, stigmergy and digital pheromones, cultural evolution, knowledge graphs as substrates, software visualisation as living systems, organisms that feed on real data or real code)

### Takeaway
Three literatures already treat information as something with physical-like properties: information foraging (patches, scent, diet), stigmergy (marks that are deposited, sensed, evaporate and diffuse), and software-as-city visualisation (metrics mapped to size and place). 2025–2026 work finally joins these with capable agents: LLM agents coordinating only through an evaporating shared artifact, societies whose artifacts outlive individuals, and real code as the evolving organism (genetic improvement, Core War). I found no published system in which organisms literally metabolise a real code/document corpus level upon level.

### Cited Findings

**Information foraging**
- Information foraging theory assumes people "modify their strategies or the structure of the environment to maximize their rate of gaining valuable information". Three model families: **information patch** models (time allocation, filtering and enrichment where information is clustered), **information scent** models (judging value from proximal cues), **information diet** models (which items to select and pursue); ACT-IF is the production-system process model (1999) [E] — [Pirolli & Card, Psychological Review 106(4), 1999](https://psycnet.apa.org/fulltext/1999-11924-001.html)

**Stigmergy and digital pheromones**
- Pheromone mechanics as summarised in a 2026 paper: trails "evaporate over time but are reinforced by successful foragers", so a colony finds short paths without central command [E] — [StigmergyRouter, ACM 2026](https://dl.acm.org/doi/full/10.1145/3786335.3813191)
- Automatically designed robot-swarm behaviours that lay and sense artificial pheromones performed as well as or better than manual designs and showed "spatial organisation, memory, and communication" (2024) [E] — [Salman et al., Communications Engineering 2024](https://www.nature.com/articles/s44172-024-00175-7)
- Digital pheromones as an indirect communication medium combined with deep RL, demonstrated on physical robots forming shapes (2020) [E] — [Xu et al., MobiCom 2020 demo](https://dl.acm.org/doi/10.1145/3372224.3417318)
- Symmetric stigmergy with foundation-model agents: agents "coordinate entirely through a shared artifact", each observing "a region's local quality signals (the sensed pressure field)" and proposing a patch, "with no planner or manager ... and no inter-agent messages"; "two pheromone stores evaporate each tick so that stale patches are forgotten"; a one-hop propagation operator spreads activation; when the field stops improving the environment escalates sampling and model capability (2026) [E] — [arXiv 2601.08129](https://arxiv.org/abs/2601.08129)
- StigmergyRouter keeps "clustered pheromone memory over semantic query embeddings", updated from execution heartbeats (success, timeout, invalid response); the hybrid gave up 3.2 points of routing accuracy (89.5% vs 92.7%) but improved failed-agent avoidance (95.7% vs 83.5%); authors limit the claim to "an adaptive overlay on strong semantic routing, not ... a replacement" (2026) [E] — [ACM 2026](https://dl.acm.org/doi/full/10.1145/3786335.3813191)

**Cultural evolution and persistent artifacts with LLM agents**
- SwarmWorld: 50–200 initially homogeneous LLM agents explore a spatial, materially constrained world, process resources, build persistent artifacts and write executable controllers "evaluated by a deterministic simulator under unseen disturbances after the agents are removed" ("splits cognition from consequence"). Shared societies developed "broader, more resilient technological portfolios than a strong best-of-N isolated-search baseline, although isolated search remains competitive for the strongest artifact"; "most reuse [began] through physical observation rather than communication" (2026) [E] — [arXiv 2608.26081](https://arxiv.org/html/2608.26081v1)
- TerraLingua: a persistent multi-agent ecology with resource constraints and limited lifespans; "agents create artifacts that persist beyond individuals, shaping future interactions and selection pressures"; observed cooperative norms, division of labour, governance attempts and branching artifact lineages; analysed by an "AI Anthropologist" (2026) [E] — [arXiv 2603.16910](https://arxiv.org/html/2603.16910)
- Minimal LLM collectives: three agents with no memory outside a turn and "a shared actively decaying text store" spontaneously develop storage-management strategies, role allocation and evolving cultural artifacts; behaviour shows "long-range coherence beyond the entropy horizon of the decaying store" (2026) [E] — [Jones & Hauert, arXiv 2606.30668](https://arxiv.org/html/2606.30668)
- Language emergence among LLM agents under efficiency pressure is compositional, drifts away from English and is learnable by weaker models from usage alone; authors claim potential for "cumulative cultural evolution" (2026) [E] — [GlossoGen, arXiv 2609.01491](https://arxiv.org/abs/2609.01491)
- Human evidence that innovation is not random variation: semantic knowledge "guides human innovation and drives cumulative culture" (agent-based model plus experiment, N = 1 243) (2025) [E] — [arXiv 2510.12837](https://arxiv.org/abs/2510.12837)
- LLM-agent cultural evolution of story plots combining individual learning with social-learning rules (random, attraction-based, conformist, anti-conformist) (2025) [E] — [JSAI 2025](https://www.jstage.jst.go.jp/article/pjsai/JSAI2025/0/JSAI2025_3O1OS44a03/_article/-char/en)

**Knowledge graphs as agent substrate; conversations as nutrients**
- OpenLife represents agent memory "as a directed graph whose nodes are atomic propositions (episodic, semantic, procedural, or identity) and whose edges are typed relations such as grounding, causal, temporal, and motivational" (2026) [E] — [arXiv 2606.31046](https://arxiv.org/html/2606.31046)
- Hyborg Agency: a "digital forest" in which LLM-driven creatures treat community chat conversations "as nutrients for AI growth", linked between a 3D environment and a chat platform (art/HCI project, 2025) [E] — [Proc. ACM CGIT 2025](https://portal.acm.org/doi/10.1145/3736778)

**Software as a city**
- CodeCity: classes as buildings, packages as districts; visible properties encode chosen software metrics; "consistent locality and solid orientation points" keep the viewer oriented (2008) [E] — [Wettel & Lanza, ICSE Companion 2008](https://dl.acm.org/doi/10.1145/1370175.1370188); [tool page (licence unverified)](https://wettel.github.io/codecity.html)
- Controlled experiment (41 participants, four locations): CodeCity gave "a statistically significant increase in terms of task correctness and decrease in task completion time" (2011) [E] — [Wettel, Lanza & Robbes, ICSE 2011](https://dl.acm.org/doi/10.1145/1985793.1985868)

**Organisms made of real code**
- Genetic improvement evolves real production code as the genome (GenProg, GISMOE; figures in section 1) [E] — [GenProg, IEEE TSE 2012](http://ieeexplore.ieee.org/document/6035728); [Langdon & Harman 2015](http://www0.cs.ucl.ac.uk/staff/w.langdon/ftp/papers/Langdon_2013_ieeeTEC.pdf)
- Core War warriors evolved by LLMs in a Turing-complete arena positioned as "a safe controlled environment" for studying adversarial program evolution (2026) [E] — [Digital Red Queen](https://arxiv.org/html/2601.03335)

### Inferences
- Candidate "physical" properties with published precedent: **scent** (cue strength predicting value, IFT), **patch density** (clustering, IFT), **pheromone level with evaporation and one-hop diffusion** (stigmergy), **decay of the store itself** (Jones & Hauert), **size/height/position from metrics** (CodeCity), **resource cost and lifespan** (TerraLingua), **typed edges** (OpenLife).
- Decay is doing real work in several 2026 systems: it removes stale marks, forces maintenance, and creates selection on what is worth rewriting. It is a cheap alternative to an explicit fitness function for knowledge objects.
- SwarmWorld's "cognition proposes, a deterministic world decides" split is the same architecture as FunSearch's LLM + evaluator, moved into a spatial world; it also reports honestly that the shared world wins on *portfolio breadth*, not on the single best artifact.

### Gaps
- No primary source on Parunak's digital-pheromone work or Grassé's original stigmergy concept was retrieved (only 2020–2026 papers that build on them).
- Memetics and formal cultural-evolution models (Boyd & Richerson, Henrich, Mesoudi) were not retrieved.
- I found **no** published artificial-life system whose organisms are built from, or feed on, a real corpus of notes/documents/code with physical-like properties and multi-level assembly. Closest: genetic improvement, Hyborg Agency, SwarmWorld. This looks like a real gap in the literature, but absence in a short search is weak evidence.
- Software visualisation "as a living system" (as opposed to a static city) was not found.
- Many 2026 items here are arXiv preprints with single-source claims; none was cross-checked.

---

## 7. Safety of letting recombined code run (minimal instruction sets, resource limits, formal guarantees, WebAssembly, gas metering)

### Takeaway
Three complementary published guarantees exist: *language-level soundness* (valid WebAssembly either returns well-typed values, traps, or diverges — never undefined behaviour, and memory-safe), *bounded execution* (deterministic fuel/gas that halts a program at an exact instruction count, or static rejection of unbounded loops as in eBPF), and *capability restriction of the host interface* (verified runtimes such as WaVe). Evolutionary systems in practice rely on step caps (BFF), time/memory limits (FunSearch) and sandboxes with human oversight (DGM), which is weaker than what the PL literature offers.

### Cited Findings
- WebAssembly offers "compact representation, efficient validation and compilation, and safe low to no-overhead execution" and "has been designed with a formal semantics from the start" (2017) [E] — [Haas et al., PLDI 2017](https://dl.acm.org/doi/10.1145/3062341.3062363)
- Soundness theorem: a valid configuration either reduces to values of the expected types, traps, or diverges; this "proves the absence of undefined behavior", implies no invalid calls or illegal local accesses, "guarantees memory safety, and ... ensures the inaccessibility of code addresses or the call stack" (2018 CACM version) [E] — [CACM research highlight](https://cacm.acm.org/research/bringing-the-web-up-to-speed-with-webassembly)
- Mechanised: an Isabelle specification with "a verified executable interpreter and type checker" and a "fully mechanised proof of the soundness of the WebAssembly type system"; the effort exposed issues in the official specification (2018) [E] — [Watt, CPP 2018](https://dl.acm.org/doi/10.1145/3167082)
- Current specification states the type system "is sound, implying both type safety and memory safety with respect to the WebAssembly semantics" (WebAssembly 3.0 draft dated 2026-10-01) [E] — [WebAssembly spec, soundness appendix](https://webassembly.github.io/spec/core/appendix/properties.html)
- These guarantees "only hold true if the WebAssembly runtime's implementation is correct"; VeriWasm is a translation validator proving that compiled code's control flow and memory accesses cannot escape the sandbox "for all inputs" (2022) [E] — [Bytecode Alliance, "Security and Correctness in Wasmtime"](https://bytecodealliance.org/articles/security-and-correctness-in-wasmtime)
- WaVe: a verified WASI runtime that mechanically proves host calls preserve Wasm memory safety *and* isolate the host's file system and network, with competitive performance (2023) [E] — [Johnson et al., IEEE S&P 2023](https://www.computer.org/csdl/proceedings-article/sp/2023/933600b986/1OXH4dZquM8)
- Wasmtime **fuel**: "completely deterministic: the same program run with the same amount of fuel will always be interrupted at the same location"; costs more overhead than epochs. **Epoch** interruption: about a 10% slowdown, but non-deterministic because it is based on wall time. Exhaustion raises `Trap::OutOfFuel` [E] — [Wasmtime docs, "Interrupting Execution"](https://docs.wasmtime.dev/examples-interrupting-wasm.html?highlight=fuel)
- EVM gas: a transaction pays an intrinsic gas amount before execution; "Code execution depletes gas, and gas may not go below zero, thus execution may exit before the code has come to a natural halting state" [E] — [Ethereum Yellow Paper](https://ethereum.github.io/yellowpaper/paper.pdf)
- eBPF verifier: step one "does DAG check to disallow loops and other CFG validation" and detects unreachable instructions; step two simulates every instruction along all paths tracking register and stack types; callable host functions are whitelisted per program type and argument types are checked [E] — [Linux kernel documentation, eBPF verifier](https://www.kernel.org/doc/html/latest/bpf/verifier.html)
- Practice in evolutionary systems: BFF runs each concatenated pair "for a fixed number of steps or until the program ends" [P] — [arXiv 2406.19108](https://arxiv.org/html/2406.19108); FunSearch discards programs that "did not execute within the imposed time and memory limits" and used "a sandbox for safely executing generated code" [P] — [Nature 2023](https://www.nature.com/articles/s41586-023-06924-6); DGM experiments used "sandboxing, human oversight" [E] — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- Interaction nets offer a type discipline giving "deterministic and deadlock-free" parallel reduction — a guarantee from the composition rule itself rather than from a sandbox (1990) [E] — [Lafont, POPL 1990](https://dl.acm.org/doi/10.1145/96709.96718)

### Inferences
- Four published ways to bound a recombined program, usable as alternatives at a design fork: (1) hard step cap per interaction (BFF); (2) deterministic fuel/gas charged per instruction and paid from a budget (Wasmtime fuel, EVM); (3) static verification that rejects unbounded programs before they run (eBPF); (4) wall-clock/memory limits with discard (FunSearch).
- Gas is the only one of these that doubles as an *economy*: it is both a safety bound and an "energy budget" that can be owned, spent and inherited, which matches the artificial-life notion of metabolism. Determinism (fuel, not epochs) is needed if runs must be reproducible.
- A minimal instruction set with no host calls (BFF tapes, Core War) is safe by construction but cannot touch real data; as soon as blocks read real files, safety moves to the host-call interface, where capability whitelists (eBPF helper lists, WASI/WaVe) are the published answer.
- Language soundness does not cover semantic harm: a well-typed, fuel-bounded block can still corrupt the knowledge it is allowed to write. That needs the tuple-space/blackboard discipline (append-only or versioned shared store) from section 4.

### Gaps
- EVM per-opcode gas table and the exact out-of-gas state-revert rule were not extracted (excerpt covered intrinsic gas and the halting sentence only).
- eBPF bounded-loop support (kernel 5.3+) and instruction-count limits: not confirmed this session; the fetched page describes only the loop-free DAG check.
- AlphaEvolve's and OpenEvolve's actual sandboxing mechanisms were not read.
- No source found that formally analyses safety of *self-modifying* or evolving code populations (as opposed to single untrusted programs).
- Overhead figures for fuel metering were not found (only "more than epochs", epochs about 10%).

---

## 8. Cross-cutting design forks: at least three published answers for each design question

### Takeaway
For every one of the five design questions the literature offers five or more distinct, cited answers; the answers differ mainly in how much is designed in advance (types, grammars, need lists) versus left to emerge (random collision, compression, decay), and scaling evidence is strongest for designed-interface + external-evaluator systems and weakest for fully emergent ones.

### Cited Findings

**Fork A — What is a block?**
- A1. An arbitrary self-modifying byte tape of fixed length 64 (BFF, 2024) — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- A2. A λ-expression / combinator term (AlChemy 1990s, revisited 2024; Combinatory Chemistry 2020) — [arXiv 2408.12137](https://arxiv.org/abs/2408.12137); [ALIFE 2020](https://direct.mit.edu/isal/article/doi/10.1162/isal_a_00258/98409/Combinatory-Chemistry-Towards-a-Simple-Model-of)
- A3. A logic circuit with a truth table, starting from NAND (Arthur & Polak 2006) — [Complexity 2006](https://onlinelibrary.wiley.com/doi/10.1002/cplx.20130)
- A4. A program that is itself a module inside a team (TPG 2017/2021) — [ACM TELO 2021](https://dl.acm.org/doi/10.1145/3468857)
- A5. A named, typed library function obtained by compression (DreamCoder 2021, Stitch 2023, LILO 2024) — [PLDI 2021](https://dl.acm.org/doi/10.1145/3453483.3454080)
- A6. An executable skill with a natural-language description, or an abstract goal plus implementations (Voyager 2023, PolySkill 2026) — [arXiv 2305.16291](https://arxiv.org/abs/2305.16291); [ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/e350897ed832f9cad6f2e223e7acad6d-Paper-Conference.pdf)
- A7. A whole program or whole agent codebase (FunSearch 2023, AlphaEvolve 2025, DGM 2025) — [Nature 2023](https://www.nature.com/articles/s41586-023-06924-6); [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- A8. A statement/edit of an existing real program (GenProg 2012) — [IEEE TSE 2012](http://ieeexplore.ieee.org/document/6035728)
- A9. A passive tuple or a data component on an entity (Linda 1985; ECS 2019) — [TOPLAS 1985](https://dl.acm.org/doi/10.1145/2363.2433); [PACM HCI 2019](https://dl.acm.org/doi/10.1145/3331150)

**Fork B — How do blocks connect (the common interface)?**
- B1. Concatenate and execute as one (BFF) — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- B2. Function application (AlChemy) — [arXiv 2408.12137](https://arxiv.org/html/2408.12137v2)
- B3. Typed stacks, any instruction sequence valid (Push 2002) — [GPEM 2002](https://link.springer.com/article/10.1023/A:1014538503543)
- B4. A grammar that maps a genome to a syntactically valid program (GE 1998) — [EuroGP 1998](https://link.springer.com/chapter/10.1007/BFb0055930)
- B5. Typed ports and wiring diagrams; syntax (operad) separate from semantics (algebra) (2021) — [Proc. R. Soc. A 2021](https://royalsocietypublishing.org/rsta/article/477/2250/20210099/82376/Operads-for-complex-system-design-specification)
- B6. Pattern matching on a shared multiset or tuple space (Gamma; Linda) — [MSCS 2006](https://www.cambridge.org/core/journals/mathematical-structures-in-computer-science/article/abs/generalised-multisets-for-chemical-programming/1DA5F4D3BA88B6746C1836BA223EB633); [TOPLAS 1985](https://dl.acm.org/doi/10.1145/2363.2433)
- B7. Levels of a blackboard (Hearsay-II 1980) — [Computing Surveys 1980](https://mas.cs.umass.edu/Documents/Erman_Hearsay80.pdf)
- B8. Membranes with transport rules (CHAM 1992; P systems 2000) — [TCS 1992](https://www.sciencedirect.com/science/article/pii/030439759290185I); [JCSS 2000](https://www.sciencedirect.com/science/article/pii/S0022000099916938)
- B9. Marks in a shared environment that evaporate (stigmergy with LLM agents, 2026) — [arXiv 2601.08129](https://arxiv.org/abs/2601.08129)
- B10. Natural-language name + docstring + call signature (LILO AutoDoc 2024) — [ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/819cebb05f993840e8a52d7564c5c282-Paper-Conference.pdf)

**Fork C — Who proposes combinations?**
- C1. Nobody: random pairwise collision (BFF; AlChemy) — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- C2. Random wiring of existing parts (Arthur & Polak) — [Arthur's note](https://sites.santafe.edu/~wbarthur/Papers/AP_expt_explanation.pdf)
- C3. Syntactic mutation/crossover operators (CGP, LGP, UMAD) — [GECCO 2018](https://portal.acm.org/doi/10.1145/3205455.3205603)
- C4. The evolving programs themselves (autoconstructive evolution) — [GECCO 2012](http://faculty.hampshire.edu/lspector/pubs/p75.pdf)
- C5. A neural search policy trained on replayed and imagined problems (DreamCoder) — [Phil. Trans. A 2023](https://royalsocietypublishing.org/rsta/article/381/2251/20220050/112456/DreamCoder-growing-generalizable-interpretable)
- C6. An LLM as semantic mutation operator, optionally an ensemble chosen by a bandit (ELM 2022; ShinkaEvolve 2026) — [arXiv 2206.08896](https://arxiv.org/abs/2206.08896); [ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/7886b9bafe76c52fd568db10ff9772df-Paper-Conference.pdf)
- C7. A meta-agent, or the agent rewriting itself (ADAS 2024; DGM 2025) — [arXiv 2408.08435](https://arxiv.org/abs/2408.08435); [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- C8. A scheduler picking the most promising knowledge source (Hearsay-II focus of control) — [Computing Surveys 1980](https://mas.cs.umass.edu/Documents/Erman_Hearsay80.pdf)
- C9. An automatic curriculum proposing the next task (Voyager) — [arXiv 2305.16291](https://arxiv.org/abs/2305.16291)

**Fork D — What decides viability?**
- D1. Self-replication/persistence in the soup, no external fitness (BFF; AlChemy organisations) — [arXiv 2406.19108](https://arxiv.org/html/2406.19108)
- D2. Matching one of a list of needs (truth tables), then cost (Arthur & Polak) — [SFI WP 04-12-042](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/25/61/25617f0e-394e-4a2c-9f60-0dedc2557d82/04-12-042.pdf)
- D3. Test cases, selected case-by-case (lexicase) or as a suite (GenProg) — [GECCO 2023](https://dl.acm.org/doi/10.1145/3583131.3590375); [IEEE TSE 2012](http://ieeexplore.ieee.org/document/6035728)
- D4. A deterministic sandboxed evaluator with time/memory limits (FunSearch) — [Nature 2023](https://www.nature.com/articles/s41586-023-06924-6)
- D5. Compression gain over a corpus (Stitch) — [POPL 2023](https://dl.acm.org/doi/10.1145/3571234)
- D6. Descendants' aggregate performance, not own score (HGM 2026) — [ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/821d20219c2f14850af1b5220f0ed13f-Paper-Conference.pdf)
- D7. Quality *and* novelty/diversity niche (MAP-Elites in ELM; LLM-judged in QDAIF; code-novelty rejection in ShinkaEvolve) — [ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/5b9bef4eae0f574cedbf9f4bf29d8ae7-Paper-Conference.pdf)
- D8. Tests living inside the world that emit copies of whatever passes (endogenous selection, 2025) — [arXiv 2509.03534](https://arxiv.org/abs/2509.03534)
- D9. Beating all previous champions (Digital Red Queen 2026) — [arXiv 2601.03335](https://arxiv.org/html/2601.03335)
- D10. Surviving decay / a deterministic world after the authors are removed (Jones & Hauert 2026; SwarmWorld 2026) — [arXiv 2606.30668](https://arxiv.org/html/2606.30668); [arXiv 2608.26081](https://arxiv.org/html/2608.26081v1)

**Fork E — How is a level closed and reused?**
- E1. Encapsulation on need satisfaction; the circuit becomes a primitive for further wiring (Arthur & Polak) — [Complexity 2006](https://onlinelibrary.wiley.com/doi/10.1002/cplx.20130)
- E2. Module capture/destruction by mutation operators (modular CGP; ADFs) — [EuroGP 2004](https://link.springer.com/chapter/10.1007/978-3-540-24650-3_17)
- E3. A team becomes a node other teams can point to (TPG) — [EuroGP 2017](https://web.cs.dal.ca/~mheywood/OpenAccess/open-kelly17a.pdf)
- E4. Refactor the solved corpus and add the best abstraction to the language (DreamCoder sleep phase; Stitch) — [PLDI 2021](https://dl.acm.org/doi/10.1145/3453483.3454080)
- E5. Compress, then name and document (LILO) — [ICLR 2024](https://proceedings.iclr.cc/paper_files/paper/2024/file/819cebb05f993840e8a52d7564c5c282-Paper-Conference.pdf)
- E6. Store a verified skill in a retrievable library; later create / merge / improve (Voyager; SkillComposer) — [arXiv 2305.16291](https://arxiv.org/abs/2305.16291); [EMNLP Findings 2026](https://aclanthology.org/2026.findings-emnlp.759.pdf)
- E7. Membrane/organisation closure: a self-maintaining set becomes a unit (AlChemy L1 -> L2; P systems) — [arXiv 2408.12137](https://arxiv.org/html/2408.12137v2)
- E8. Archive entry as stepping stone: the whole variant stays available as a parent (ADAS; DGM) — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- E9. Supersession with cascade removal of dependants no longer needed ("avalanches of destruction") — [Arthur's note](https://sites.santafe.edu/~wbarthur/Papers/AP_expt_explanation.pdf)

**How far each approach has been shown to scale**
- BFF: single level (replicators) from tapes of 64 bytes; 40% of runs within 16k epochs; origin claim contested in 2026 — [arXiv 2406.19108](https://arxiv.org/html/2406.19108); [arXiv 2607.01483](https://arxiv.org/html/2607.01483v1)
- AlChemy: two organisational levels (L1, L2); L2 composition of independently evolved organisations rarely succeeds (455 pairs tested) — [arXiv 2408.12137](https://arxiv.org/html/2408.12137v2)
- Arthur & Polak: from NAND to a 4-bit adder (basic design) or an 8-bit adder (streamlined design) in 250 000 steps — [SFI WP](https://sfi-edu.s3.amazonaws.com/sfi-edu/production/uploads/sfi-com/dev/uploads/filer/25/61/25617f0e-394e-4a2c-9f60-0dedc2557d82/04-12-042.pdf)
- Avida: EQU from NAND via rewarded intermediates; case-study lineage of 111 steps — [Nature 2003](https://www.nature.com/articles/nature01568)
- TPG: 20 Atari games; two ViZDoom levels — [EuroGP 2017](https://web.cs.dal.ca/~mheywood/OpenAccess/open-kelly17a.pdf); [TELO 2021](https://dl.acm.org/doi/10.1145/3468857)
- Genetic improvement: 50 000-line system 70x faster; 55/105 bugs in >5 M lines — [TEVC 2015](http://www0.cs.ucl.ac.uk/staff/w.langdon/ftp/papers/Langdon_2013_ieeeTEC.pdf); [GenProg page](https://squareslab.github.io/genprog-code)
- Stitch: 3–4 orders of magnitude faster than DreamCoder's compressor — [POPL 2023](https://dl.acm.org/doi/10.1145/3571234)
- AlphaEvolve: 67 open mathematical problems; 48-multiplication 4x4 complex matrix product — [PNAS 2026](https://www.pnas.org/doi/10.1073/pnas.2536158123); [arXiv 2506.13131](https://arxiv.org/abs/2506.13131)
- DGM: SWE-bench 20.0% -> 50.0%, Polyglot 14.2% -> 30.7% — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- SwarmWorld: 50–200 LLM agents; advantage in portfolio breadth, not best single artifact — [arXiv 2608.26081](https://arxiv.org/html/2608.26081v1)

### Inferences
- A rough spectrum: *fully emergent* (BFF, AlChemy) has shown 1–2 levels; *random proposer + designed need list + encapsulation* (Arthur & Polak, Avida) has shown roughly 5–10 levels of circuit depth but only inside a hand-written ladder of needs; *designed interface + learned proposer + external evaluator* (DreamCoder, AlphaEvolve, DGM) reaches real-world usefulness but closes levels implicitly or over fixed corpora. No published system combines an emergent substrate, an open-ended need generator and explicit level closure.
- The recurring failure modes to design against, each with a citation above: capture by trivial replicators (AlChemy L0); bloat (trees); cycling/re-introduction (30% of lines); selection on immediate score killing stepping stones (HGM mismatch; Lenski); stored-but-unused blocks (under 18% reuse); evaluation noise and budget-dependent rankings (2026 critiques); non-composability of independently evolved organisations (AlChemy L2).
- Where the need list comes from is the least-solved fork. Published options: hand-written list (Arthur & Polak), auto-curriculum (Voyager), all-previous-opponents (DRQ), modularly varying goals (Kashtan & Alon), tests living in the soup (2025 AlChemy paper).

### Gaps
- This matrix reflects abstracts and excerpts; several entries (ADF mechanics, AlphaEvolve database design, Voyager retrieval) rest on text I did not re-read in full.
- No source measures depth-of-reuse (how many levels of blocks-made-of-blocks) in a comparable way across approaches; the scaling list mixes incomparable metrics.
- Not covered for lack of retrieved sources: gene regulatory network encodings, HyperNEAT/CPPN modules, Tierra, chemlambda, spatial/aggregate computing, autonomic computing, Kahn dataflow networks, the adjacent possible, memetics, Promptbreeder/Eureka/OMNI-EPIC, POET-style open-ended environment generation.
