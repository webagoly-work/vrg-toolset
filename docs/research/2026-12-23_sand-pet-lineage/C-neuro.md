# Computational neuroscience and neural control of behaviour: a dated lineage, a browser plan, a ladder

All web sources read 2026-12-23.

## How to read the source marks
- **[F]** I read the file itself.
- **[S]** I saw it only in a web search excerpt (a summary of the page, not the page).
- **[M]** From my own background knowledge. The URL was not opened. Treat as **unverified**.
- **[P]** Found in this project's own repositories.

nature.com, flywire.ai, codex.flywire.ai, zenodo.org and male-cns.janelia.org are blocked by this session's network settings, so no paper or terms page on them was read directly. Model descriptions are mine unless the row says [F]; an [S] mark usually verifies the citation, not the equations. "Licence: not checked" means I did not read it.

## Already in the project [P]
- `docs/research/konnektom-labor/` and `data-vault: pages/proton-vault/konnektom-labor.html` (vault cell `pv.content.konnektom`): a browser page with all FlyWire v783 neurons (n=139,248, 54,490,417 synapses, 15,090,883 connections in its data header) and a cell-type-level activity model. Its `gen-fly.py` reads the FlyWire annotation TSV and Shiu's `Connectivity_783.parquet` ("about 100 MB" per its README). Reusable starting point.
- Its README credits the papers but names no data licence, and says the page was published as a claude.ai artifact. Check that against the terms in Part 2 (my conclusion).

## Part 1: lineage

| Year | Milestone (who, where) | Model, small enough to re-implement | Primary source | Open implementation / licence | Mark |
|---|---|---|---|---|---|
| 1907 | Lapicque, integrate-and-fire (J. Physiol. Pathol. Gen.) | C dv/dt = -(v-v0)/R + I; at threshold emit a spike and reset. The leaky form is the usual later reading. | https://www.columbia.edu/cu/neurotheory/Larry/AbbottBrResBul99.pdf (review) | trivial to write | S |
| 1911 | T. Graham Brown, half-centre (Proc. R. Soc. B 84:308) | Two units inhibit each other and fatigue; they alternate with no rhythmic input. | https://doi.org/10.1098/rspb.1911.0077 | trivial to write | S (author name M) |
| 1943 | McCulloch and Pitts (Bull. Math. Biophys. 5:115) | Binary unit: fires if the sum of excitatory inputs reaches threshold and no inhibitory input is on. | https://doi.org/10.1007/BF02478259 | trivial | S |
| 1948-51 | Grey Walter's tortoises Elmer and Elsie | Two "neurons" (valves), one light sensor, one touch switch: scan, approach dim light, back off from bright light or bumps. | https://museum.cs.auckland.ac.nz/rutherfordjournal/article020101.html | hardware | S (dates vary by source) |
| 1948-52 | Ashby's homeostat; "Design for a Brain" | Coupled units; if an essential variable leaves bounds, re-draw the weights at random until stable (ultrastability). | https://en.wikipedia.org/wiki/Homeostat | trivial | S/M (book year unverified) |
| 1949 | Hebb, "The Organization of Behavior" | Weight grows when pre and post are active together. | https://en.wikipedia.org/wiki/Hebbian_theory | trivial | S |
| 1952 | Hodgkin and Huxley (J. Physiol. 117:500) | Four ODEs: voltage plus gates m, h, n for Na and K channels. | https://doi.org/10.1113/jphysiol.1952.sp004764 | many; not checked | S (DOI M) |
| 1958 | Rosenblatt, perceptron (Psychol. Rev. 65:386) | y = step(w.x+b); w += eta*(target-y)*x (the later textbook form of the rule). | https://doi.org/10.1037/h0042519 | trivial | S |
| 1972 | Wilson and Cowan (Biophys. J. 12:1) | Two rates: tau dE/dt = -E + S(aE - bI + P); same form for I. | https://doi.org/10.1016/S0006-3495(72)86068-5 | trivial | S (DOI M) |
| 1982 | Hopfield (PNAS 79:2554) | Symmetric weights from stored patterns; asynchronous sign updates fall into the nearest memory. | https://redwood.berkeley.edu/wp-content/uploads/2018/08/hopfield82.pdf | trivial | S |
| 1984 | Braitenberg, "Vehicles" (MIT Press) | Sensor-to-motor wires, crossed or not, excitatory or inhibitory: fear, aggression, love. | https://en.wikipedia.org/wiki/Braitenberg_vehicle | trivial | S |
| 1986 | White, Southgate, Thomson, Brenner: C. elegans wiring, 302 neurons (Phil. Trans. R. Soc. B 314:1) | A wiring diagram, not a model. | https://doi.org/10.1098/rstb.1986.0056 | WormAtlas; not checked | M |
| 1986 | Brooks, subsumption (IEEE J. Robot. Autom. 2:14) | Layered finite-state behaviours; a higher layer suppresses or inhibits lower outputs. | https://doi.org/10.1109/JRA.1986.1087032 | trivial | S |
| 1988 / 1997 | Sutton, TD learning; Schultz, Dayan, Montague, dopamine as reward prediction error (Science 275:1593) | delta = r + gamma*V(s') - V(s); V(s) += alpha*delta. Dopamine behaves like delta. | https://doi.org/10.1126/science.275.5306.1593 | trivial | S |
| 1993 | Ekeberg, lamprey neuromechanics (Biol. Cybern. 69:363) | Segmental oscillator network drives muscles of a 2-D body in water. | https://doi.org/10.1007/BF01185408 | ModelDB 37212 exists; not checked | S (DOI as reported) |
| 1995-96 | Beer, CTRNNs and minimally cognitive agents | tau_i dy_i/dt = -y_i + sum_j w_ji*s(y_j+theta_j) + I_i; weights evolved; agents orient, discriminate shapes, point. | https://www.cs.swarthmore.edu/~meeden/DevelopmentalRobotics/beer03.pdf (2003 follow-up) | many; not checked | S (equation M) |
| 1998-2000 | STDP (Bi and Poo; Song, Miller, Abbott) | dw = +A+*exp(-dt/tau+) if pre before post, -A-*exp(dt/tau-) if after. | https://doi.org/10.1523/JNEUROSCI.18-24-10464.1998 | trivial | M |
| 2003 | Izhikevich neuron (IEEE TNN 14:1569) | v' = 0.04v^2+5v+140-u+I; u' = a(bv-u); if v>=30: v=c, u+=d. | https://ieeexplore.ieee.org/document/1257420 | author's MATLAB; not checked | S (equation and URL M) |
| 2007 | Ijspeert et al., salamander robot (Science 315:1416) | Chain of coupled phase oscillators with limb oscillators; two drive signals set speed, turn and swim/walk switch. | https://infoscience.epfl.ch/record/101375 | not checked | S |
| 2011- | OpenWorm: c302 (nervous system), Sibernetic (SPH body) | Connectome-based multi-level neuron models driving a fluid-particle body. | https://docs.openworm.org/preview/integrate-design-documents/Projects/c302 | open source; licence not checked | S (start year M) |
| 2014 | Busbice: C. elegans connectome drives a Lego EV3 robot | Integrate-and-fire units on the worm graph; sonar stands for the nose, motor neurons drive wheels. | https://i-programmer.info/news/105/7985.html | not checked | S |
| 2015 | Markram et al., Blue Brain neocortical microcircuit (Cell 163:456): about 31,000 neurons, about 37M synapses, juvenile rat | Morphologically detailed Hodgkin-Huxley neurons. Not browser-scale. | https://doi.org/10.1016/j.cell.2015.09.029 | NMC portal; not checked | S |
| 2019 | Cook et al., both sexes of C. elegans (Nature 571) | Hermaphrodite 302 neurons, male 385. | https://pmc.ncbi.nlm.nih.gov/articles/PMC6889226 | data; not checked | S |
| 2020 | Fly hemibrain (Scheffer et al., eLife): about 25,000 neurons, about 20M synapses | Partial central-brain wiring. | https://doi.org/10.7554/eLife.57443 | neuPrint; not checked | S (DOI M) |
| 2023 | Larval Drosophila brain (Winding et al., Science): 3,016 neurons, about 548,000 synapses | Small whole-brain graph; a good intermediate rung. | https://pmc.ncbi.nlm.nih.gov/articles/PMC7614541 | data; not checked | S |
| 2024 | FlyWire FAFB v783 (Dorkenwald et al., Nature 634:124): 139,255 neurons, 5x10^7 synapses (text: 54.5M), adult female | Whole central brain plus optic lobes. No nerve cord. | https://doi.org/10.1038/s41586-024-07558-y | data terms in Part 2 | S |
| 2024 | Schlegel et al., whole-brain annotation (Nature 634:139) | Superclasses and 8,453 cell types. | https://doi.org/10.1038/s41586-024-07686-5 | github.com/flyconnectome/flywire_annotations; reports conflict on licence (none / CC BY 4.0) | S |
| 2024 | Eckstein, Bates et al., transmitter prediction (Cell) | Sign of each neuron's output from EM images; reported 87% per synapse, 94% per neuron. | https://zenodo.org/record/10593546 | not checked | S |
| 2024 | Shiu et al., whole-brain LIF (Nature 634:210) | See the box below. 91% of 164 predictions matched experiment (second-hand). | https://doi.org/10.1038/s41586-024-07763-9 | github.com/philshiu/Drosophila_brain_model, **MIT** (code) | F (model.py, LICENSE), S |
| 2024 | Lappalainen et al., flyvis (Nature 634:1132) | Connectivity of 64 visual cell types fixed; unknown neuron/synapse parameters fitted by deep learning; matches recordings from 26 studies. | https://doi.org/10.1038/s41586-024-07939-3 | github.com/TuragaLab/flyvis; licence not checked | S |
| 2024 | MANC, male nerve cord (Takemura et al.): about 23,000 neurons | Wiring of the fly's "spinal cord". | https://www.janelia.org/manc-connectome | neuPrint; licence not checked | S |
| 2024 | FANC, female nerve cord (Azevedo et al., Nature 631:360): about 14,600 cell bodies, about 45M synapses | Same, female, with leg and wing motor neurons. | https://doi.org/10.1038/s41586-024-07389-x | not checked | S |
| 2024 | NeuroMechFly v2 (Wang-Chen et al., Nat. Methods 21:2353); v1 was 2022 | MuJoCo fly body with vision and smell; controllers are pluggable. | https://pubmed.ncbi.nlm.nih.gov/39533006/ | github.com/NeLy-EPFL/flygym; MPL 2.0 on PyPI for 1.x, 2.x not checked | S (v1 year M) |
| 2025 | flybody (Vaxenburg et al., Nature 643:1312) | MuJoCo fly, 67 body parts, 102 degrees of freedom; walking and flight by learned controllers. | https://doi.org/10.1038/s41586-025-09029-4 | github.com/TuragaLab/flybody; licence not checked | S |
| 2025-26 | Larval zebrafish: ZAPBench activity (over 70,000 neurons); Fish1 whole-brain connectome draft, 2026 | Activity forecasting benchmark; structure still being proofread. | https://research.google/blog/improving-brain-models-with-zapbench/ | not checked | S |
| 2026 (Jun) | BANC, female brain and nerve cord (Bates et al., Nature 656:957): about 188,000 neurons, 199M predicted synapses | Motor control is spread over local, body-part loops; brain circuits supervise. | https://doi.org/10.1038/s41586-026-10735-w | github.com/htem/BANC-project, **CC BY 4.0** (data) | S |
| 2026 (Sep) | Male CNS (Berg et al., Cell 189:5527): 166,691 neurons, 11,691 types (also given as 11,710); press: over 125M synaptic connections | Brain, optic lobes and nerve cord of one male. | https://doi.org/10.1016/j.cell.2026.08.015 ; https://male-cns.janelia.org/download/ | v1.0, **CC BY 4.0** (data) | S |
| 2026 (Feb) | FlyGM (arXiv preprint) | The connectome as the graph of a neural controller, trained by deep RL in MuJoCo: walk, turn, fly. Trained weights, so not an emulation. | https://arxiv.org/abs/2602.17997 | not checked | S |
| 2026 (Mar) | Eon Systems embodied fly (company post, not a paper) | Connectome models coupled to a body; the company says the body is not driven by the full motor hierarchy. | https://eon.systems/updates/embodied-brain-emulation | not checked | S |
| 2026 (Oct) | Pugliese et al., walking CPG from the nerve cord connectome (Nature) | Drive DNg100 in a VNC simulation; a three-neuron core (two excitatory, one inhibitory) produces the leg rhythm. | https://doi.org/10.1038/s41586-026-11195-y | github.com/smpuglie/Pugliese_2026; licence not checked | S |
| 2026 (Oct) | Minnick et al., untrained brain+cord, 172,433 neurons, closed loop (arXiv preprint) | Untuned LIF on the wiring reached 95% of odour sources; rewired control 18%. | https://arxiv.org/abs/2610.33881 | not checked | S (second-hand summary) |

### The Shiu model, from the code [F]
Source: https://raw.githubusercontent.com/philshiu/Drosophila_brain_model/main/model.py (MIT, (c) 2023 Philip Shiu and Nico Spiller).

    dv/dt = (v0 - v + g) / tau_m     (frozen while refractory)
    dg/dt = -g / tau_s               (frozen while refractory)
    spike when v > v_th; then v = v_rst, g = 0
    on a presynaptic spike, after t_dly:  g_post += w
    w = ("Excitatory x Connectivity" column: signed synapse count) * w_syn

v0 = v_rst = -52 mV; v_th = -45 mV; tau_m = 20 ms; tau_s = 5 ms; refractory 2.2 ms; t_dly = 1.8 ms; w_syn = 0.275 mV (the one free parameter). Stimulation: Poisson input at 150 Hz added straight to v with weight w_syn*250; stimulated neurons get refractory 0. Silencing: zero the neuron's outgoing weights. Trial 1 s, 30 runs. The file sets no time step (Brian2's default is 0.1 ms [M]).

Consequence (mine): with no input nothing fires. The creature needs sensory or tonic drive for every behaviour.

### What remains unsolved
- Gap junctions, neuromodulators, neuropeptides, receptor and channel expression are not in these models [S: https://journals.biologists.com/jeb/article/224/21/jeb242740 ; https://arxiv.org/pdf/2611.31644].
- Synapse sign is predicted from images, not measured [S].
- Point neurons and missing leg proprioception limit walking rhythm [S, third-party project reports].
- The brain-to-body interface (descending neuron activity to joint torques) is still partly hand-built or learned [S: Eon post, FlyGM].
- One animal per dataset; plasticity and internal state are mostly absent [M/S].

## Part 2: fly brain in a browser, in steps

### Data files

| File | Content and size | Licence as reported | Mark |
|---|---|---|---|
| `Connectivity_783.parquet` (Shiu repo) | 15,091,983 rows (pre, post, signed count); about 100 MB | Repo LICENSE is MIT for "software and associated documentation". The data derives from FlyWire (my conclusion: FlyWire terms still apply). | rows S (third party); size P |
| `Completeness_783.csv` (Shiu repo) | 138,639 rows (neuron list); about 3.2 MB in one mirror | as above | S |
| FlyWire annotations TSV | about 31.7 MB | reports conflict: no licence file / CC BY 4.0 | S |
| `proofread_connections_783.feather` (Zenodo 10676866) | 852 MB, per neuropil, with transmitter probabilities | secondary sources say CC BY 4.0; others say all v783 is CC BY-NC 4.0 | S, **conflict** |
| MaleCNS v1.0 flat connectome | weights 1.1 GB, annotations 13 MB, transmitters 42 MB | CC BY 4.0 | S |
| BANC | size not checked | CC BY 4.0 | S |

URLs: https://github.com/philshiu/Drosophila_brain_model ; https://github.com/flyconnectome/flywire_annotations ; https://zenodo.org/records/10676866 ; https://www.virtualflybrain.org/docs/data/download-connectomes/

### Can FlyWire data ship inside an offline app?
I could not open the terms. What the excerpts say:
- flywire.ai/guidelines, as reported: the public release is "made available under license CC BY-NC 4.0". https://flywire.ai/guidelines ; also https://edit.flywire.ai/principles.html [S]
- One package page says CC BY-NC-SA 4.0 instead (https://pypi.org/project/connectome-kg/0.13.0/) [S].
- The EM images behind it (Zheng et al. 2018) are CC BY-NC 4.0 (https://flywire.ai/tos, older edit.flywire.ai copy) [S].

My conclusion, not legal advice: under CC BY-NC 4.0 you may redistribute, including a derived subset, **for non-commercial use with attribution and a note of changes** (deed wording from memory [M]: https://creativecommons.org/licenses/by-nc/4.0/). A paid or commercial app may not. Before shipping: read flywire.ai/guidelines and /tos yourself. If commercial use or certainty matters, use **MaleCNS or BANC (CC BY 4.0)**. Both also include the nerve cord, which walking needs. The catch: Shiu's validation was done on FlyWire, not on these.

### Size and memory (my estimates)
Full set: 138,639 neurons, 15.09M connection pairs. Keeping only pairs with 5 or more synapses gives about 2.7M (one browser project's figure, https://github.com/RaphaelSR/fly-brain-bench [S]); this changes model behaviour and must be checked against the full run.

Assumptions: sparse rows with uint32 target + int16 weight = 6 bytes per pair, plus about 12 bytes of state per neuron and an 18-slot delay ring (dt 0.1 ms) of 4 bytes per neuron per slot. "Out-edges kept" = all connections leaving the chosen neurons (the upper bound). "Internal only" = random subset, both ends inside (edges scale with the square of the fraction).

| Fraction | Neurons | Pairs, internal only to out-edges kept (all) | Edge memory, all pairs | Edge memory, 5+ only | Neuron state + delay ring |
|---|---|---|---|---|---|
| 10% | 13,864 | 0.15M to 1.5M | 0.9 to 9 MB | 0.2 to 1.6 MB | 1.2 MB |
| 25% | 34,660 | 0.94M to 3.8M | 6 to 23 MB | 1 to 4 MB | 3 MB |
| 50% | 69,320 | 3.8M to 7.5M | 23 to 45 MB | 4 to 8 MB | 6 MB |
| 100% | 138,639 | 15.1M | about 91 MB | about 16 MB | about 12 MB |

Speed: real time at dt 0.1 ms is about 167 steps per 60 fps frame. A dense update of 138k neurons in plain JS will not keep that up (estimate, not benchmarked). Options: dt 0.5 to 1 ms (check against the 0.1 ms run), slow motion, update only active neurons, or WebGPU.

### Choosing the 10%
Superclass counts (FlyWire, Schlegel et al. [S]): optic intrinsic 77,536; central intrinsic 32,388; visual projection 8,053; central-brain sensory 5,512; ascending 2,362; visual centrifugal 524. Descending about 1,300, motor about 100 [M]. Kenyon cells 5,177 [S, secondary]; central complex about 3,000 (hemibrain, https://elifesciences.org/articles/66039 [S]). Antennal lobe count: not found.

1. **By activation (recommended, my conclusion).** Run the full model offline for each behaviour's stimulus, keep every neuron that ever spikes, and take the union. Because a neuron that never spikes sends nothing and there is no background activity, removing it does not change the spikes for that same input and random seed. This holds only for the tested stimuli and combinations. Measure the union's size; it is not known in advance.
2. **By circuit.** Seeds (sugar and water taste, Johnston's organ, looming LC4/LPLC2, olfactory receptors) plus k synaptic hops to output neurons (MN9, aDN, giant fibre, DNa02).
3. **By superclass.** Sensory + descending + motor + central complex + mushroom body is roughly 15,000, about 11% (my sum, rough). The optic lobes are over half the brain; leave them for last or replace them with flyvis.
4. **Random.** Only as a control: at 10% about 1% of connections survive, and behaviour is lost.

Present the percentage honestly: a subset is not "10% of a fly's mind".

Limits of FlyWire alone: walking command neurons (DNg100, DNa02) act in the nerve cord, which FlyWire lacks. Drive legs with a CPG rung, or add MANC/BANC/MaleCNS wiring. Ring-attractor dynamics will not necessarily appear from untuned LIF (unverified); plan a hand-built ring.

### Existing browser implementations [all S; only webgpu-fly had a licence shown; no commit dates read]

| Project | What | Licence |
|---|---|---|
| https://github.com/abgnydn/webgpu-fly | FlyWire LIF + MANC + flybody, WebGPU/WASM | MIT (code, as reported) |
| https://github.com/RaphaelSR/fly-brain-bench | FlyWire, 138,639 neurons, 2.7M connections, no dependencies | data "CC-BY 4.0"; code not checked |
| https://github.com/Jadog1122/fly-with-a-real-brain | 45,808 FlyWire neurons drive a 3-D pet (close to this design) | not checked |
| https://github.com/huilo1/FlyRun | MaleCNS, WebGPU with CPU fallback | not checked |
| https://github.com/tanishqbaweja/frankenfly | MaleCNS, WebGPU, body + platformer | not checked |
| https://github.com/Lulzx/fly-brain | 165k LIF in WASM + MuJoCo flybody + flyvis | not checked |
| https://github.com/itsyuimorii/fly-connectome-webgpu | MaleCNS, TensorFlow.js WebGPU kernels, unfinished | not checked |

### Behaviours with published circuit explanations

| Creature action | Circuit | Source | Mark |
|---|---|---|---|
| Start feeding (extend proboscis) | sugar/water taste neurons to motor neuron MN9 | Shiu 2024, above | S (MN9 name M) |
| Groom antennae | Johnston's organ to interneurons to aDN descending neurons | https://elifesciences.org/articles/08758 (Hampel 2015) | S |
| Start walking | DNg100 descending, then nerve cord CPG | https://doi.org/10.1038/s41586-026-11195-y | S |
| Turn | left-right difference in DNa02 | https://elifesciences.org/articles/102230 | S |
| Walk backwards | moonwalker descending neurons | Bidaye 2014, https://doi.org/10.1126/science.1249964 | M |
| Escape jump | LC4 (approach speed) + LPLC2 (size) onto the giant fibre | https://pubmed.ncbi.nlm.nih.gov/30827912/ (Ache 2019) | S |
| Keep a heading | EPG ring attractor | https://doi.org/10.1126/science.aal4835 (Kim 2017) | S (DOI M) |
| Approach / avoid odour, learn it | antennal lobe to mushroom body; output neurons code valence; dopamine teaches | https://elifesciences.org/articles/04580 (Aso 2014) | S |
| Sleep | dorsal fan-shaped body (Donlea 2011); **disputed** by De et al. 2023 | https://pmc.ncbi.nlm.nih.gov/articles/PMC4382448 (review excerpt; link-to-claim match unverified) | S |
| Hunger vs thirst | four ISN neurons: AKH raises activity (eat sugar), high osmolality lowers it (drink) | Jourjine 2016, Cell 166:855; https://elifesciences.org/articles/88143 | S |
| Courtship song / approach | male P1 neurons; needs male data (MaleCNS) | https://link.springer.com/article/10.1007/s12264-018-0281-z (review; match unverified) | S |

## Part 3: ladder (12 rungs)
Frame costs are my estimates for plain JS on a mid-range laptop at 60 fps. None was benchmarked.

| # | Rung (era) | Adds to visible behaviour | Cost per frame |
|---|---|---|---|
| 1 | Braitenberg wires (history: Walter 1948, Braitenberg 1984) | Turns to or from light and smell | under 0.01 ms |
| 2 | Walter/Ashby: two units plus a need variable and random re-wiring | Explores, backs off from bumps, recovers when stuck | under 0.01 ms |
| 3 | Subsumption layers (1986) | Priorities: avoid beats seek; idle grooming | under 0.05 ms |
| 4 | Half-centre and coupled-oscillator CPG (1911, 2007) | A real gait; smooth speed and turning | under 0.1 ms |
| 5 | CTRNN, 5 to 20 units, evolved offline (1995) | Memory of a moment: tracking, hesitation, shape choice | under 0.1 ms |
| 6 | TD learning and dopamine-like error (1997) | Learns which smell or place pays | under 0.1 ms |
| 7 | 100 to 1,000 spiking neurons with STDP (Izhikevich 2003) | Variable, bursty, habit-forming responses | 0.5 to 2 ms |
| 8 | Hand-built fly modules: EPG ring, mushroom body, giant fibre escape | Heading home, odour learning, sudden jump | 0.5 to 2 ms |
| 9 | Connectome about 10%: activation-chosen LIF subset | Feeding and grooming emerge from measured wiring | 1 to 8 ms (dt 0.5 to 1 ms) |
| 10 | 25%: add olfaction, central complex, more descending neurons | Richer, competing reactions | 3 to 15 ms |
| 11 | 50%: add visual projection neurons and part of the optic lobes, or flyvis | Sees looming and moving things | 5 to 30 ms CPU; prefer WebGPU |
| 12 | 100% FlyWire (then MaleCNS/BANC with nerve cord) | Whole-brain competition; with the cord, wiring-driven leg rhythm | WebGPU, likely slower than real time on weak hardware |

A larval-brain rung (3,016 neurons) could sit between 8 and 9 as a complete small brain.

## Instructions met in outside content
The search tool's results end with a line telling the reader to list sources as markdown links. Sources are linked above. No other instructions aimed at an agent were noticed.
