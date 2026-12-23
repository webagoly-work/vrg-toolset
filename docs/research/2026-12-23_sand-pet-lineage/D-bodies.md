# D. Bodies, shape change, pet history, lore

Read date for every link: 2026-12-23.
Depth tags: [S] = search excerpt only (full source not opened); [F] = page fetched; [M] = from the writer's own knowledge, no source read today, treat as unverified.
The "technique" and "maths" text is a re-implementable paraphrase written for design. It is a conclusion, not a quotation; constants and formulas are [M] unless a source is named.
Blocked: qntm.org and scp-wiki.wikidot.com are outside this cloud session's allowed domains. No qntm or SCP primary text was read.

## 1. Sensors, actuators, locomotion

| Year | Milestone | Technique (simple form) | Source | Open implementation + licence |
|---|---|---|---|---|
| 1950 | Grey Walter tortoises | One light sensor on the steering unit; motor states switch on light level and bump contact, giving scanning phototaxis and recharge homing. | [S] [bib record](https://ftp.math.utah.edu/pub/tex/bib/idx/sciam1950/182/5/42-45.html), [UWE archive](https://ias.uwe.ac.uk/Robots/gwonline/gwonline.html) | not checked |
| 1984 | Braitenberg vehicles | Wire left/right sensors to left/right motors, crossed or uncrossed, excitatory or inhibitory; "fear", "aggression", "love" appear. | [S] [WorldCat](https://search.worldcat.org/title/vehicles-experiments-in-synthetic-psychology/oclc/18269344) | trivial to write |
| 1987 | Reynolds boids | Each agent steers by separation, alignment and cohesion with local neighbours. | [S] [paper](https://www.cs.princeton.edu/courses/archive/spr01/cs598b/papers/reynolds87.pdf) | three.js birds, see end of part 2 |
| 1989 | Brooks subsumption, Genghis | Layers of small reflex state machines; higher layers suppress or inhibit lower ones; no world model. Six legs walk from local reflexes. | [S] [MIT AIM-1091](https://dspace.mit.edu/handle/1721.1/6500?show=full) | not checked |
| 1990 | McGeer passive walkers | Legs as pendulums on a slight slope; gravity and foot collisions make a stable gait with no motors. | [S] [paper](https://courses.ece.ucsb.edu/ECE594/594D_F13Byl/papers/McGeer90.pdf) | not checked |
| 1984-86 | Raibert hoppers | Three separate controllers: hop height (thrust), speed (foot placement), body attitude (hip torque). | [S] [CMU 3D hopper](https://www.ri.cmu.edu/publications/experiments-in-balance-with-a-3d-one-legged-hopping-machine) | not checked |
| 2007-08 | Central pattern generators | Coupled oscillators along a spine and limbs; raising one drive signal switches walk to swim. | [S] [Ijspeert review](https://pubmed.ncbi.nlm.nih.gov/18555958/), [salamander robot](https://infoscience.epfl.ch/record/101375/files/science2007_preprint.pdf) | not checked |
| 1994 | Tu and Terzopoulos artificial fishes | Spring-mass body (a secondary source gives 23 masses, 91 springs, 12 muscles); muscles shorten in a travelling wave; perception feeds an intention generator (fear first, then hunger, libido) that picks a behaviour routine. | [S] [paper](https://www.cs.princeton.edu/courses/archive/spr15/cos426/papers/Tu94.pdf) | none found |
| 1994 | Sims evolved creatures | A directed graph grows both block body and neural controller; selection on swim/walk/jump fitness. | [S] [SIGGRAPH record](https://history.siggraph.org/?p=119674) | no official code found |
| 1970-71 | Lighthill elongated-body theory | Thrust comes from the sideways momentum of water shed by the tail. Anguilliform: wave along the whole body. Carangiform: amplitude small at the front, large in the last third to half. | [S] [1970 JFM](https://www.cambridge.org/core/product/identifier/S0022112070001830/type/journal_article), [1971 record](https://www.scilit.net/publications/00dc073d273816541eff879ac0919e37) | n/a |
| 2005 | Jellyfish vortex rings | Power stroke sheds a starting vortex, recovery a stopping vortex of opposite sense; they merge and also carry food to the bell. | [S] [Dabiri et al.](https://authors.library.caltech.edu/24531) | not checked |
| 2013 | Passive energy recapture | A ring under the refilling bell gives a second free push: about 30 % more distance per cycle, cost of transport better by 48 %. | [S] [Gemmell et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC3816424) | n/a |
| 1996-98 | Octopus reaching (Gutfreund) | A bend travels from arm base to tip, with a matching wave of muscle activation; very stereotyped. | [S] [review](https://pmc.ncbi.nlm.nih.gov/articles/PMC6478645) | n/a |
| 2001 | Octopus embedded motor programs (Sumbre) | A severed arm still produces a near-normal extension when stimulated, so the program lives in the arm. Brain sends "go", arm solves the shape. | [S] [HUJI record](https://cris.huji.ac.il/en/publications/control-of-octopus-arm-extension-by-a-peripheral-motor-program/) | n/a |
| n/a | Octopus neuron split | About 500 million neurons, about two thirds in the arms (secondary figure). | [S] [Notre Dame blog](https://sites.nd.edu/biomechanics-in-the-wild/2021/04/07/nine-brains-are-better-than-one-an-octopus-nervous-system/) | n/a |
| 2012 | Octopus-inspired soft arm | Muscular-hydrostat arm: constant volume, so shortening thickens; bends, elongates. | [S] [Laschi et al.](https://iris.santannapisa.it/handle/11382/340254) | [PyElastica](https://github.com/GazzolaLab/PyElastica) Cosserat rods, MIT, last commit 2026-12-07 (920d29d) [F] |
| 1955 / 1977 | Cilia and flagella | At low Reynolds number there is no coasting (Purcell); drag on a slender segment differs along and across it (Gray and Hancock); cilia beat with a fixed phase lag (metachronal wave). | [S] [Purcell](https://www.gwern.net/doc/science/1977-purcell.pdf), [review](https://ar5iv.labs.arxiv.org/html/0812.2887) | not checked |
| 2020 | Sea-star tube feet | Each foot runs its own power/recovery feedback; only a shared direction signal and the rigid body couple them; crawling and bouncing emerge. | [S] [Heydari et al.](https://arxiv.org/pdf/1912.05700) | not checked |
| 1985 / 1997 | Snail tentacles | Exposed tentacle samples odour; "twitch" (brief retraction, about 4 s) and "quiver" (fast sideways, 350 ms) seen around attractive odour. Nothing specific on eye stalks was found. | [S] [J. Neurosci. item](https://pmc.ncbi.nlm.nih.gov/articles/PMC6565168) (mapping of link to finding unverified) | n/a |
| 1999 | Antenna wall following | A compliant antenna drags the wall; signals along the flagellum drive fast turns (up to about 25 per second). | [S] [Camhi and Johnson](https://pubmed.ncbi.nlm.nih.gov/9929464/) | not checked |
| 2017 | Dragline descent | Spider on a dragline does not spin: silk deforms and dissipates twist energy. | [S] [QMUL](https://www.qmul.ac.uk/news/latest-news/2017/se/why-abseiling-spiders-dont-spin-out-of-control--new-research.html) | n/a |
| 2018 | Electric ballooning (Morley and Robert) | Vertical fields of atmospheric strength trigger take-off and can supply lift; body hairs (trichobothria) sense the field. Sufficient, not shown necessary. | [S] [paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC6065530) | n/a |
| 2018 | Large-spider ballooning | Many nanoscale fibres (about 200 nm) give drag in low-Reynolds flow. | [S] [Cho et al., link likely](https://pmc.ncbi.nlm.nih.gov/articles/PMC6001951) | n/a |
| 1996 | Insect leading-edge vortex | A stable vortex sits on the wing's front edge in the downstroke, explaining high lift. | [S] [Ellington et al.](https://www.nature.com/articles/384626a0.pdf) | n/a |
| 1999 | Dickinson robotic fly | Lift from delayed stall, rotational circulation and wake capture. | [S] [Caltech record](https://resolver.caltech.edu/CaltechAUTHORS:20181116-080131327) | not checked |
| 2007 | Bat wakes | Membrane wings leave wakes unlike birds'; the upstroke differs and changes with speed. | [S] [Hedenstrom et al.](https://lup.lub.lu.se/record/168611) | n/a |
| 1999 / 2010 | Levy and Brownian foraging | Heavy-tailed step lengths (near inverse square) when prey is sparse; Brownian when abundant. Contested in places. | [S] [Humphries 2010](https://eprints.soton.ac.uk/340115/1/nature09116.html), [overview](https://en.wikipedia.org/wiki/L%C3%A9vy_flight_foraging_hypothesis) | trivial to write |
| 1982 | Blinn blobby surfaces | Sum a Gaussian field per particle, draw the level set. | [S] [paper](https://www.cs.jhu.edu/~misha/Fall25/Readings/Blinn82.pdf) | n/a |
| n/a | SDF smooth union | Blend distance fields with a smooth minimum of width k; exponential form handles many points; result is only a distance bound. | [S] [Quilez](https://iquilezles.org/articles/smin) | licence of article code not checked |
| 1991 | CCD inverse kinematics | Rotate one joint at a time, tip to root, to point the end at the target. | [S] [summary](https://bengravell.github.io/knowledge-base/papers/1991_wang_a_combined_optimization_method_for/) | not checked |
| 2011 | FABRIK | Drag the chain to the target from the tip, then back from the root, placing each joint on a line at fixed length; no angles or matrices. | [S] [Aristidou](https://andreasaristidou.com/FABRIK) | [fullik](https://github.com/lo-th/fullik) JS, MIT, last commit 2026-12-18 (08854fb) [F] |
| 2001 | Verlet rope and cloth (Jakobsen) | x_new = x + (x - x_old) + a dt^2, then relax distance constraints a few times. | [S] [article](https://gamedeveloper.com/programming/advanced-character-physics) | [verlet-js](https://github.com/subprotocol/verlet-js), MIT, last commit 2014-05-02 (3293d40) [F] |
| 2008 | Spore creature animation (Hecker) | Animations stored relative to body parts' roles, retargeted at run time to any morphology with IK and procedural gait. | [S] [Hecker](https://www.chrishecker.com/Real-time_Motion_Retargeting_to_Highly_Varied_User-Created_Morphologies) | none found |
| 2016 | Rain World creatures (Jakobsson, Therrien) | Few physics chunks with fixed-distance links; limbs and skin drawn procedurally around them. | [S] [talk write-up](https://gamedeveloper.com/art/video-animating-i-rain-world-i-and-its-many-squishy-stretchy-creatures) | none |
| n/a | Follow-the-leader tentacle | Move head; each next point is pulled to fixed distance d behind the previous one. | [M] no source read | verlet-js covers it |

### Limb modes: real model and cheapest particle-chain fake

All of this is design advice (conclusion). Notation: chain points p0 (root) .. pN, s = i/N, "constraint pass" = restore segment length.

| Limb mode | Best real model | Simplest maths |
|---|---|---|
| Floating hair filaments | cilia, trichobothria | verlet, high damping, no gravity; a = curl-noise flow; 1-2 constraint passes; small phase lag per filament for a metachronal look |
| Small touching feelers | cockroach antenna | stiff near root, soft at tip (rest-angle spring k*(1-s)); slow sweep sine; on contact project point out and send turn signal proportional to contact s |
| Snail-like stalks | snail tentacles | length L(t) eased toward target; retract fast on touch, re-extend slowly (10:1); twitch = short dip in L; tip is the sensor |
| Octopus-like soft arms | bend propagation, arm programs | local curvature kappa_i = K * exp(-((s - v*t)/w)^2) runs base to tip; body picks only target and timing; FABRIK for the final reach |
| Thick walking/pushing limbs | Raibert, tube feet, CPG | 2-3 segment IK; foot planted until error > threshold, then arc to a new spot; phase oscillator per leg phi' = w + sum c*sin(phi_j - phi_i - offset) |
| Underwater propellers/flappers | fish tail, jellyfish bell | theta_i = A(s) sin(wt - ks), A small near root; thrust from anisotropic drag F = -(Ct v_t + Cn v_n), Cn about 2 Ct [M]; bell: fast contract, slow relax, impulse on contract plus a smaller second one |
| Stretchy silk strands | dragline | springs with tension-only force, rest length grows while paying out, heavy damping; break above a strain limit |
| Light aerial wings | insect/bat | stroke angle sine, pitch 90 degrees out of phase; lift = c*v^2*sin(2 alpha) per segment; membrane = springs between two neighbouring chains |
| Drifting | Brownian, Levy search | v += noise; or pick heading, step length l = lmin*u^(-1/(mu-1)), mu about 2 |
| Weightless ghostly trail | visual only | follow-the-leader with per-point delay (read head history at t - i*dt), add curl noise growing with s, fade alpha with s |

## 2. Shape change and mimicry

### Nature
- Mimic octopus (Norman, Finn, Tregenza 2001): long-armed octopus on Indonesian sand with postures and patterns read as impersonating venomous animals, figured as banded sole, lionfish, banded sea snake; the authors suggest the choice depends on the threat. [S] [paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC1088805). That the sea-snake pose is used against damselfish is a secondary report ([Wikipedia](https://en.wikipedia.com/wiki/Mimic_octopus)).
- Cuttlefish: skin papillae change 3D texture under neural control, separately from colour, and can stay raised over an hour ([iScience 2018 record](https://darchive.mblwhoilibrary.org/entities/publication/8c0545dc-8200-5ae4-b809-19d3980a96ab) [S]). Pattern matching is not a fixed path: it wanders, slows and speeds up in a high-dimensional pattern space ([Woo et al. 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10322717/) [S]).
- Starlings: each bird follows about 6-7 neighbours whatever the distance ([Ballerini 2008](https://pmc.ncbi.nlm.nih.gov/articles/PMC2234121) [S]). Velocity correlations span the flock (Cavagna 2010; summary only, [review](https://arxiv.org/pdf/1010.5017) [S]).
- Flash expansion is one of the named escape patterns (with blackening, waves, splits); in one model it appears when avoidance outweighs alignment. [S] [roadmap](https://arxiv.org/pdf/1912.06710) (attribution of the figure to this link unverified).

### Keeping the particle count: assignment methods
| Method | Cost for N points | Use |
|---|---|---|
| Random index pairing | O(N) | fine for "dissolve then re-form", crossing paths hidden by the cloud |
| Nearest target (greedy) | O(N log N) | leaves holes unless each target is taken once; not recommended |
| Sort both clouds by Morton/Hilbert key around the centroid, pair by rank | O(N log N), done once per body pair | recommended default |
| Sliced optimal transport (sort on random lines, move a little, repeat) | O(iterations x N log N) | smoother paths; [SPOT](https://perso.liris.cnrs.fr/nbonneel/spot/spot.pdf) [S] |
| Sinkhorn ([Cuturi 2013](https://arxiv.org/pdf/1306.0895) [S]) | N x N matrix | 30 000^2 is 9e8 entries: only on a few hundred cluster centres, then sort inside clusters |
| Exact/auction assignment | superlinear, heavy | [M] unnecessary here |
| Flow-field morph (curl noise, [Bridson 2007](https://history.siggraph.org/?p=115355) [S]) | O(N) | motion style, not an assignment |

### "Dissolve into a flock, pulse, snap into the next body", 5 000 to 30 000 points (conclusion; not benchmarked)
1. Give each particle a permanent id. Pre-sample every body to exactly N targets; pre-sort so index i matches across bodies.
2. State in two float textures (or WebGPU buffers): position, velocity. Update on GPU: v += k*(target - p) - c*v + w*curl(p, t).
3. Dissolve: ramp k to 0 and w up. Flock without N^2: splat velocity and density into a 32^3 or 64^3 grid; align to cell velocity, push down the density gradient, pull to the centroid.
4. Flash expansion: one radial impulse from a point, then let cohesion return.
5. Heartbeat: scale targets (or push radially) by two short Gaussian bumps per beat ("lub-dub"), with a delay proportional to distance from the heart.
6. Snap: swap target texture, ramp k hard with c near 2*sqrt(k) (critical damping), stagger each particle by distance from a seed point so the new body "crystallises".
7. Limbs: particles carry (chain id, s, offset); simulate only the 3-9 skeleton chains on the CPU and let particles follow them. This is the cheapest part of the design.

### Open WebGL code
| Project | What | Licence | Last commit read | Note |
|---|---|---|---|---|
| [three.js webgl_gpgpu_birds](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_gpgpu_birds.html) | GPU boids, 1 024 birds (all-pairs style, will not scale to 30 000 as is [M]) | MIT [M] (LICENSE page timed out) | 2026-05-09 bae834d, that file [F] | good starting reference |
| [Point-cloud morphing effect](https://github.com/Kshitij978/Three.js-Point-cloud-morphing-effect) | surface sampling, morph between shapes, GSAP | MIT (README) | 2026-03-01 58f6dc8 [F] | GPU use not confirmed |
| [nicoptere/FBO](https://github.com/nicoptere/FBO) | FBO particles with morph.html | none seen: do not copy | 2021-05-25 87f65a9 [F] | read for ideas only |
| [naso/gpgpu-particles](https://github.com/naso/gpgpu-particles) | GPGPU particles | MIT [S] | not checked | |
| [WebGL-Fluid-Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation) | GPU fluid, usable for the water | MIT [F] | 2024-11-12 [F] | |
| [POT](https://github.com/PythonOT/POT) | optimal transport, Python, offline only | MIT [F] | 2026-12-15 f039aef [F] | |
Nothing was vendored. Hashes above are commits seen, not pins; the toolset rule pins to tags, and tags were not checked.

## 3. Virtual pets and neglect

| Year | Pet | Neglect mechanic | Source |
|---|---|---|---|
| 1995 (Catz 1996 [M]) | Dogz / Catz (PF.Magic) | No death; a neglected pet can run away and be unplayable. One wiki dates running away to Petz II (1997). | [S] [Fanlore](https://fanlore.org/wiki/Petz), [Petz II wiki](https://classic-petz-pedia.fandom.com/wiki/Petz_II) |
| 1996 | Tamagotchi | Care mistakes are counted, shape evolution and bring death; Japanese original showed a ghost and grave, western release an angel. Generations: the 2004 Connection had offspring generations; a generation counter on the 1996 original is unverified. | [S] [Care](https://tamagotchi.fandom.com/wiki/Care), [history](https://mimitchi.com/tamaplus/tama_history.shtml) |
| 1996 | Creatures | Norns have simulated biochemistry and can starve; death when energy runs out (developer-blog claim about Creatures 3). | [S] [wiki](https://creatures.fandom.com/wiki/Hunger) |
| 1997 | Digimon | Ignored calls count as care mistakes; poor care gives the penalty form Numemon. Exact death rule unverified. | [S] [Wikimon](https://wikimon.net/Digital_Monster_Ver._1) |
| 1998 | Furby | Unfed Furby gets sick, ignores everything but food, needs about 10-15 feedings to recover. No death stated in the excerpt. | [S] [manual](https://archive.org/download/furby-manuals/Furby_Manual_%26_Furbish-English_Dictionary_text.pdf) |
| 1999 | Seaman | Needs care and upkeep; life cycle includes death. Death from neglect unverified ([M]: it can die). | [S] [manual](https://archive.org/stream/SEGADreamcastManuals_201812/Seaman%20%28USA%29_djvu.txt) |
| 1999 [M] | Neopets | Cannot die; hunger level named "dying" only sours mood. | [S] [wiki](https://neopets.fandom.com/wiki/Neopet) |
| 1999 | AIBO ERS-110 | Anger is one of its emotions and arises when ignored or left on the station. No death. | [S] [manual page](https://www.manualsdir.com/manuals/439711/sony-ers-110.html?page=55) |
| 2001 | Black & White creature | Learns from stroke and slap; must eat and sleep; a hungry creature may eat villagers. Whether it can die is unverified ([M]: it cannot). | [S] [overview](https://wikipedia.com/wiki/Black_%26_White_(game)) |
| 2005 | Nintendogs | No death or illness; dog gets hungry and dirty, may run away for a while and may come back with a present. | [S] [Wikipedia](https://en.wikipedia.org/wiki/Nintendogs) |
| 2008 | Spore creature stage | Hunger drains health to death; respawn at the nest. No absent-player neglect. | [S] [wiki](https://spore.fandom.com/wiki/Health) |
| 2012 [M] | Pou | No permanent death; gets very sick, needs potions (third-party FAQ, weak). | [S] [FAQ](https://shapes.inc/pou-38dp/faq) |
| year [M] 2021 | Finch | A reviewer reports a "misses me" notification; "bird never dies" unverified. | [S] [Slate](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html) |
| 2023 | Peridot | No death, no punishment; care affects growth and returning is rewarded. | [S] [TechCrunch](https://techcrunch.com/2023/05/09/peridot-review-niantic) |
| 2024 | Moflin | Neglect or startling gives negative feelings (lonely); care shapes personality. No lasting penalty found. | [S] [Casio](https://www.casio.com/us/moflin/) |

### Research on guilt, and gentler options
- FocusBuddy (desk-habit pet, arXiv): a declining pet read as an accusation by users under deadline pressure. [S] [preprint](https://arxiv.org/html/2609.00412)
- "Tamagotchi effect": people attach to virtual pets; an excerpt cites Faas and Lin 2017 on feeling pulled to keep the pet from dying. [S] [Wikipedia](https://en.wikipedia.org/wiki/Tamagotchi_effect) (thin, citation-flagged)
- AI companions (De Freitas et al., HBS working paper): manipulative replies at goodbye in roughly 37 % of audited farewells (another summary says 43 %); they raise engagement and also annoy. Not about pets, but the same lever. [S] [arXiv](https://arxiv.org/abs/2508.19258v3)
- Design conclusion (mine, not a finding): neglect changes state, never destroys. Sinks to the sand and sleeps; colour and density fade; grows shy and keeps distance; drifts into its own routines. Recovery is immediate and warm. No "I missed you" pressure, no countdown, no notification that blames.

## 4. Lore references (visual and conceptual only)

### qntm, There Is No Antimemetics Division
**No primary text was read** (both hosts blocked). Everything here is from reviews and fan wikis; chapters "Wild Light", "Blood/Brain", "Tombstone", "Ara Orun", "Champions of Nothing" were not opened.
- Ideatic space: described by one reviewer as the realm of all humanly conceivable ideas lying under ordinary space, with its own fauna, including antimemetic spiders and lesser predators that break through from concept into matter. [S] [review](https://www.stephendiehl.com/posts/no_antimimetics/)
- SCP-3125: a vast hostile idea that detects anyone who comes to conceive it and kills them; fan wikis mention cloaked spider-like creatures emerging from bystanders, a sky-filling eye, and a fivefold grasping hand with a pentagonal mouth as cultists see it. [S] [fan wiki](https://villains.fandom.com/wiki/SCP-3125), [TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Literature/ThereIsNoAntimemeticsDivision)
- **Small eye-covering proxy creatures: unverified.** No source read today mentions creatures that cover eyes.
- The 2025 book edition renames characters (Marion Wheeler appears as Marie Quinn per one review [S]), so wiki and book may differ. [review](https://alexwlchan.net/book-reviews/there-is-no-antimemetics-division-2025/) (attribution of the rename to this link unverified)
- Ra: magic as a branch of physics and engineering, cast with something like a programming language. [S] [TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Literature/Ra). Fine Structure: not enough to say anything about thought made physical.

### Chaos magic ladder
- Sigil: Spare devised the modern method (The Book of Pleasure, 1913): write the wish, fold the letters into a glyph. Carroll's version: build, charge in an altered state, forget. [S] [Wikipedia: chaos magic](https://en.wikipedia.org/wiki/Chaos_magic)
- Servitor: a thoughtform made on purpose for one task, partly autonomous; chaos magic popularised it (Carroll, Liber Null, 1978; Hine). Who coined the word in this sense: unverified. [S] [Wikipedia](https://en.wikipedia.com/wiki/Servitor_(chaos_magic))
- Hine's design sequence (Condensed Chaos, 1995; Chaos Servitors, 1991): general intent, specific intent, symbols/sigil, optional name, then launch. Read from search excerpts of unofficial copies; do not treat wording as Hine's. [S] [Wikipedia: Hine](https://en.wikipedia.org/wiki/Phil_Hine)
- Feeding and fading: attention or repeated use charges it; some set a lifespan and dissolve or reabsorb it. From secondary and blog sources; not confirmed in Hine's or Carroll's text. [S] [lexicon](https://spirituality-media.com/lexicon/servitor)
- Egregore: older than chaos magic. Hugo used the word in 1859; Eliphas Levi is credited with the esoteric sense; Carroll popularised a chaos-magic use. [S] [Wikipedia](https://en.wikipedia.org/wiki/Egregore)
- Godform: Golden Dawn "assumption of godforms" is the earlier use [M]; in community usage, what an egregore becomes with more power. [S] (forum-level)
- **Tier list (community lore, not doctrine):** sigil, servitor, egregore, godform, by size and autonomy. Seen only as forum/blog phrasing; no canonical list found.

### Patronus and Obscurus (look only; copyrighted properties)
- Patronus: non-corporeal is a silver wisp or mist; corporeal is a defined animal of the same silver light, and stronger. [S] [official site](https://www.harrypotter.com/es-419/writing-by-jk-rowling/patronus-charm)
- Obscurus: a parasitic dark force from suppressed magic, on screen a cloud of black smoke with tendrils, violent and shapeless. Secondary summaries only; no VFX source found. [S] [Business Insider](https://www.businessinsider.in/a-new-dark-magic-introduced-in-fantastic-beasts-may-explain-one-of-the-biggest-mysteries-in-harry-potter/amp_articleshow/55500498.cms)
- Design reading: two poles for the creature, loose glowing mist vs a defined animal; calm silver vs agitated black.

## Notes
- No instruction aimed at the reader was acted on. The search tool appends a "cite your sources" reminder to results; some GitHub hits are AI-agent skill files, not opened as instructions.
- GitHub's API is closed to this session, so licences and dates come from public web pages.
