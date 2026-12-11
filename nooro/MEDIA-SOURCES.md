# Nooro: media sources, an extended view (research, 2026-12-09)

A survey of books, films, games, art and techniques that share ideas or foundations with Nooro, leaving out the
ones already in the Nooro files. **Research only:** nothing here is a decision. Each entry says what the work is,
what it shares with Nooro, which Nooro element it speaks to, and one concrete thing worth taking from it.
Take mechanisms, moods and principles from these works, never their names, characters or art.

## Already in the Nooro record (left out below)

qntm's *Ra* (the dream) and *Five Five Five Five Five* / SCP-3125 (the Fifth); SCP-3930 (the Unwatched Field);
SCP antimemetics; the noosphere as a word; whale-fall as a natural fact; *Foundation* (Apple TV+) sand murals;
*Edge of Tomorrow* tentacle bundles (SIGGRAPH 2014); *Dark Souls* phantoms; the Room of Requirement
(*Hogwarts Legacy*); *Doodle God*; the $1 / $P gesture recognisers; the 2022 "Superman UE5" demo and Epic's City
Sample (*The Matrix Awakens*). The home PC's `IDEAS-LAYERS.md` was not readable here, so a source below may
already be in it.

## Shortlist: the ten closest fits, with the Founder's influence weights

**Influence** (the Founder, 2026-12-09) is not how much the idea is liked but how much weight the source should have on
Nooro's presence overall, out of 10. The Founder's notes are kept in their words; the longer entries below are written
to follow them.

| # | Source | Medium | Influence | Founder's note |
|---|--------|--------|:---:|----------------|
| 8 | Borges, "Tlön, Uqbar, Orbis Tertius" (1940) | story | **9** | awesome fit for creation |
| 9 | *Infinite Craft* (Neal Agarwal, 2024) | web game | **9** | amazing fit; keep the language side too: words should become as much part of the engine as gestures and movements (secondary for now); a sophisticated seeded generator that connects to words and meaning could link the two |
| 2 | Lem, *Solaris* (1961) / Tarkovsky (1972) | novel, film | **8** | chroma sand malleable, on the edge between dunes of sand and a slowly waving ocean; a changing chroma often becomes more water-like to form, re-form or reset |
| 6 | Pullman, *His Dark Materials* (Dust) | novels | **8** | great mechanics inspiration |
| 10 | Falling-sand lineage, *Noita*, Sandspiel, and cellular automata | games, tech | **8** | great base, also for a simpler representation of the whole land beside the Unreal build; deeper research done: `docs/research/2026-12-09_cellular-automata.md` |
| 1 | Ende, *The Neverending Story* (1979) | novel | **7** | generally cool mash |
| 4 | *Sky: Children of the Light* (2019) | game | **6** | especially the focus on vocabulary for the creation engine |
| 3 | *Journey* (2012) | game | **5** | good elements; a more abstract, indirect inclusion preferred |
| 5 | Le Guin, *The Lathe of Heaven* (1971) | novel | **4** | the best part would be a revised version of its mechanics |
| 7 | *Coco* (Pixar, 2017) | film | **3** | keep it vague, ours is original enough |

## The ten in depth (ordered by influence)

**Borges, "Tlön, Uqbar, Orbis Tertius" (9/10).** An invented world whose philosophy is pure idealism: things exist as
perceived. One of its languages has no nouns, only verbs ("it moons"); lost objects are duplicated by expectation
(*hrönir*); things fade when no one attends to them (a doorway lasted as long as a beggar visited it); at the end Tlön's
objects enter our world. *For Nooro's creation:* the citable foundation of the engine's rule that patterns, shapes and
motions are the vocabulary, not nouns; expectation as a creative force (Hope cairns, Forward shadows); attention as
existence (the Attended Garden). Leave out the ending: Nooro does not leak into the world.

**Infinite Craft (9/10).** Two items combine; an unseen pair is invented by a language model once, then fixed for
everyone; a first find is announced. *For Nooro:* "invent once, fix for good" and the first-discovery mark in the sand.
**Words join gestures (the Founder's note):** a traveller can draw, move *and* say or write a word; all three feed one
seeded generator. Sketch: each input becomes a feature vector (a gesture's curvature, speed and closure; a word's
meaning as a small embedding or a hand-made semantic tag set; a movement's path); the vectors are combined and hashed
into a seed; the seed picks primitives, forming order and motion from the result grammar. Same inputs, same result;
near inputs, related results; meaning keeps words that mean alike close in result space. Secondary in order, but the
generator should be built with the word input in mind from the start.

**Solaris (8/10).** An ocean that reads minds and builds forms from memory: visitors, and vast short-lived structures
catalogued and never understood. **The Founder's direction:** chroma sand lives on the edge between dune and ocean. At
rest it is sand; when it changes it turns water-like, flowing and waving, to form, re-form or reset, then settles back
into grains. Technique: MLS-MPM with a sand law that slides to a fluid law (see the CA note, 2.6), or a grid fluid for
the colour flow. Also from Solaris: the catalogue tone for the Journal, and the weight of a memory given a body.

**Pullman's Dust (8/10).** Particles of consciousness that gather where understanding grows and drain away where it is
lost; visible only through the amber spyglass; angels are condensed Dust. *Mechanics to take:* chroma grains drawn to
attention and understanding (an attention layer in the land CA steers them); a "lens" that shows the grain flows the
eye does not see; the whales as condensed sand; a slow loss of grains through wounds in the realm (the Fifth's work).

**Falling sand and cellular automata (8/10).** The sand as a rule-driven system instead of scripts, and the base of the
simple whole-land view. See `docs/research/2026-12-09_cellular-automata.md` for the families, a layered land-CA sketch
and 25 codebases (now also collected in the Data Vault).

**The Neverending Story (7/10).** A realm that exists because people imagine; the Nothing; lies as hollow things; a
world regrown from a single grain of sand; Goab, the Desert of Colours; each wish costing a memory; the City of the Old
Emperors, where those who wished away all memory can no longer want. Taken as a mash of motifs, not a structure.

**Sky: Children of the Light (6/10).** Relive a ghost's memory, learn its gesture. **The weight is on vocabulary:** the
gestures a traveller learns from ghosts become strokes in the creation engine's vocabulary, so meeting ghosts is how the
vocabulary grows.

**Journey (5/10).** Taken abstractly and indirectly: presence without a channel, company that is felt rather than
shown, a story told by walls. No robed figure, no summit, no chirp; the Other walker's footprints are enough.

**The Lathe of Heaven (4/10).** A revised version of its mechanics only: intention shapes the sand, and forcing it gives
a literal, sideways answer, while an unforced, confident stroke gives a cohesive one. The novel's world and catastrophes
stay out.

**Coco (3/10).** Kept vague. Hearths stand on their own; the overlap is noted only so that nothing in Nooro imitates it.

## Literature and philosophy

**The idea of a realm of ideas**

- **Pierre Teilhard de Chardin and Vladimir Vernadsky, the noosphere (1920s).** The source of the word Nooro
  stands on: a "thinking layer" wrapping the Earth above the biosphere, growing toward an Omega point. *For Nooro:*
  the vertical axis (underfoot → dunes → pillars → whales → nebulae) is a noosphere laid out in space; Teilhard's
  convergence suggests the giants should drift toward each other over very long times.
- **Karl Popper, "World 3" (*Objective Knowledge*, 1972).** Ideas, theories and problems exist objectively once made,
  apart from the minds that made them, and have consequences nobody intended. *For Nooro:* Question wells are World 3
  objects in their purest form: an open problem is "there" before anyone answers it.
- **Plato's realm of Forms / the *hyperouranios topos* (Phaedrus).** Perfect forms above the sky, of which earthly
  things are shadows. *For Nooro:* inverted: Forward shadows are shadows cast by forms not yet there.
- **Carl Jung, the collective unconscious and archetypes.** A shared layer below individual minds. *For Nooro:* the
  Water Table and the Strata; archetypes as the oldest, deepest-coloured sand.
- **Richard Dawkins (*The Selfish Gene*, 1976, the "meme") and Susan Blackmore (*The Meme Machine*, 1999).** Ideas as
  replicators competing for minds. *For Nooro:* Burrs, the Fifth's ecology, and a measurable "fitness" for a wisp.
- **Robert K. Merton, multiple discovery (1961).** Calculus, evolution, the telephone, found independently at the
  same time. *For Nooro:* the factual base under the Other walker (Sheldrake's morphic resonance is the fringe version;
  keep it as flavour, not as a law).
- **Douglas Hofstadter, *Gödel, Escher, Bach* (1979) and *I Am a Strange Loop* (2007).** Self-reference and paradox as
  the stuff of mind. *For Nooro:* the Gravity law (knots that unravel along their own paradoxes) and Pops.

**Fiction where imagination is a place**

- **Michael Ende, *The Neverending Story*.** Fantastica exists because people imagine; the Nothing eats it as they
  stop; creatures thrown into the Nothing become **lies** in the human world; Bastian rebuilds the realm by wishing,
  and pays for each wish with a memory. *For Nooro:* the closest single parallel. Painted pillars (lies) and the Fifth
  get a cousin; the "each wish costs a memory" rule is a ready answer to the open question "does creation cost
  something?" in `CREATION-ENGINE.md`.
- **Michael Ende, *Momo* (1973).** The grey men steal time; Master Hora's hour-flowers bloom and fade. *For Nooro:* the
  Time law; a time-flower as an underfoot find.
- **Ursula K. Le Guin, *The Lathe of Heaven*.** A man's "effective dreams" rewrite reality; every deliberate wish comes
  out literal and wrong. *For Nooro:* the creation engine's "found, not chosen" rule; close misses that go sideways.
- **Stanisław Lem, *Solaris*.** A planet-ocean reads visitors' memories and builds "visitors" from them, physical but
  hollow at the core; the ocean also throws up vast, short-lived structures (symmetriads, mimoids) that scientists
  catalogue and never understand. *For Nooro:* ghosts and chroma scenes made from memory; the mimoid catalogue is a
  model for the Journal; the hollow visitor is the Painted pillar's emotional twin.
- **Jorge Luis Borges.** "Tlön, Uqbar, Orbis Tertius": an invented world leaks into ours; on Tlön, lost objects are
  duplicated by expectation (*hrönir*). "The Library of Babel": every possible book. "Funes the Memorious": a man who
  forgets nothing. *For Nooro:* hrönir = Hope cairns and Forward shadows; Babel = the Shore's "next possible ideas";
  Funes = what Nooro must *not* be (the 25% rule is anti-Funes).
- **Italo Calvino, *Invisible Cities* (1972).** Fifty-five short city-descriptions, each a single idea made spatial,
  told by Marco Polo to Kublai Khan. *For Nooro:* a writing model for Codex laws and Journal entries: one image, one
  idea, a paragraph. Also a direct seed for the RAM city.
- **Neil Gaiman, *The Sandman* (1989–96; Netflix 2022).** The Dreaming, ruled by Dream (who carries a pouch of sand);
  Lucien's library of books never written. *For Nooro:* the library of unwritten books is the underfoot layer's
  "words never said", at a larger scale.
- **Terry Pratchett, Discworld.** L-space (all libraries connect); "particles of raw inspiration" sleeting through the
  universe and striking the wrong mind (*Sourcery*, *Moving Pictures*). *For Nooro:* inspiration as weather.
- **Philip Pullman, *His Dark Materials* (1995–2000).** Dust: golden particles of consciousness, drawn to thinking
  beings, visible through the amber spyglass. *For Nooro:* chroma sand *is* a kind of Dust; Dust's rule (it gathers
  where understanding grows) could drive where grains settle.
- **Ted Chiang, "Story of Your Life" (1998) → *Arrival* (2016).** A written language that is non-linear; the ink
  logograms of the film are drawn whole, at once. *For Nooro:* the "unread script" on the false grove, and a
  circular, all-at-once stroke as a gesture class in the recogniser.
- **Jeff VanderMeer, *Annihilation* (2014) → Garland (2018).** Area X copies and refracts what enters it; words are
  written in living matter on the Tower's wall. *For Nooro:* eeriness without monsters; the realm quoting the
  traveller back to themselves.
- **Hermann Hesse, *The Glass Bead Game* (1943).** A game whose moves combine ideas across all fields. *For Nooro:* the
  combination table as a cultural act, not a crafting menu.
- **Arkady and Boris Strugatsky, *Roadside Picnic* (1972) / Tarkovsky's *Stalker* (1979).** The Zone; the Room that
  grants your *innermost* wish, not the one you say. *For Nooro:* the "will" session: what the traveller wants vs.
  what they think they want.
- **qntm, "Lena" (2021).** (Same author as *Ra*, a new text.) The life of an uploaded brain image, told as a wiki
  article. *For Nooro:* the ethics and tone of the memory-upload fork.

## Film and animation

- **Tarkovsky, *Solaris* and *Stalker*.** Long takes, weather, water, a zone that responds. Pace reference for the
  Unreal camera.
- ***Inside Out* (Pixar, 2015) and *Inside Out 2* (2024).** Memory orbs coloured by emotion, the memory dump where
  faded memories turn grey and dissolve, Abstract Thought (a character breaks into shapes, then lines, then colour),
  the Train of Thought, Imagination Land. *For Nooro:* colour follows feeling; the Abstract Thought sequence is a
  ready storyboard for a form losing cohesion.
- ***Coco* (Pixar, 2017).** The dead live on while someone remembers them; the "final death" when the last memory goes.
  *For Nooro:* nearly identical to Hearths; good to know before Hearths are written up publicly.
- ***Eternal Sunshine of the Spotless Mind* (2004).** Memories collapse while being relived: faces blur, buildings
  vanish, rooms fall dark. *For Nooro:* "reliving" mode in Bundle 2, each loop less exact.
- **Satoshi Kon, *Paprika* (2006).** Dreams leak into each other and into the waking world; the parade of objects.
  *For Nooro:* imagined scenes that bleed together when two ghosts meet.
- ***Inception* (2010).** Dream architecture folding on itself; the architect builds levels from memory and is warned
  not to. *For Nooro:* the rule "never build from pure memory" as a counterweight to the upload fork.
- **Tarsem, *The Fall* (2006) and *The Cell* (2000).** A told story re-cast live by the listener's imagination.
  *For Nooro:* the imagining mode (pieces appear, are replaced).
- **Dave McKean and Neil Gaiman, *MirrorMask* (2005).** A drawn world built from a girl's sketches. Look reference
  for a hand-made realm.
- **Denis Villeneuve, *Dune* (2021, 2024).** Scale of figures against dunes, brutalist monoliths in sand.
  *For Nooro:* composition reference only (pillars against horizon).

## Games

**Sand, silence and other travellers**

- ***Journey* (thatgamecompany, 2012).** A desert, a mountain, a stranger met online with no name and no words; you
  can only chirp and move together, and you learn their name only in the credits. Scarf length grows as you collect
  glyphs. *For Nooro:* the Other walker, almost exactly; the sand-surfing feel on dune faces; music that follows play.
- ***Sky: Children of the Light* (thatgamecompany, 2019).** Ancestor spirits: you light a ghostly figure and relive
  its memory as a trail of light leading through short scenes, and it teaches you a gesture (an emote). Wordless
  social play built on gestures (bow, wave, hold hands). *For Nooro:* Bundle 3 ghosts ("everything is in movement and
  gesture") and the memory-relive mechanic; the gesture vocabulary as the only language.
- ***Death Stranding* (Kojima Productions, 2019).** Asynchronous traces: ladders, ropes and signs left by other
  players appear in your world; BTs are seen only by their handprints. *For Nooro:* footprints of absent travellers;
  presence shown by trace, as the Fifth is shown by shadow.
- ***Sable* (Shedworks, 2021).** Moebius-style desert, a coming-of-age wander with no combat. *For Nooro:* a stylised
  look that runs on low-end GPUs (the GTX 1050 Ti in `SETUP.md`).
- ***Abzû* (Giant Squid, 2016).** Huge sea creatures, schools of fish, drifting meditation. *For Nooro:* the giants'
  motion and the "sit and watch" pause.

**Minds as places**

- ***Psychonauts* (2005) and *Psychonauts 2* (2021, Double Fine).** Each level is someone's mind; figments, emotional
  baggage (suitcases that cry), mental cobwebs, thought bubbles. *For Nooro:* small human things as collectibles with
  feeling (the underfoot layer).
- ***Control* (Remedy, 2019).** The Oldest House, Altered World Events, Objects of Power charged by collective belief;
  heavily SCP-influenced. *For Nooro:* Ascension (enough belief lifts a thing); bureaucratic eeriness.
- ***Outer Wilds* (Mobius, 2019).** Knowledge is the only progression; the Nomai's spiral writing, read branch by
  branch. *For Nooro:* the Journal as the only save; spirals as a gesture and as a script.
- ***Hellblade: Senua's Sacrifice* (Ninja Theory, 2017).** Psychosis rendered as a world; patterns you see in the
  landscape open doors. *For Nooro:* "nothing changes but how it is seen" (Daydreams), done seriously.
- ***Superliminal* (Pillow Castle, 2019).** Perspective changes an object's size for real. *For Nooro:* a Daydream that
  is mechanically true.
- ***Everything* (David OReilly, 2017).** Be any thing, from a grain to a galaxy; narrated by Alan Watts recordings.
  *For Nooro:* the scale axis (wisp → whale → nebula) as something you can become.
- ***Gris* (Nomada, 2018).** A world regaining colour as grief is worked through. *For Nooro:* colour follows focus;
  grief hollows and salt.

**Creation and combination**

- ***Infinite Craft* (Neal Agarwal, 2024).** Starts with water, fire, wind, earth; any two items combine, and unseen
  pairs are generated by a language model, then cached so the world becomes shared; "first discoveries" are announced.
  *For Nooro:* the step past Doodle God: a combination table with no end, still deterministic once found. A "first
  discovery" in Nooro could leave a mark in the sand for every later traveller.
- **Little Alchemy (2010) / Little Alchemy 2 (2017).** Doodle God's browser cousin; a clean, small base set.
- ***Scribblenauts* (5th Cell, 2009).** Write a noun, it appears. *For Nooro:* the opposite of the plan (nouns, a
  catalogue): a useful "don't".
- ***Dreams* (Media Molecule, 2020).** A full creation tool built on sculpted point-cloud "flecks" and the imp cursor.
  *For Nooro:* its renderer drew everything as splats and brush strokes, close in spirit to chroma sand.
- ***Townscaper* (Oskar Stålberg, 2021).** Click anywhere, the town arranges itself (wave function collapse); no wrong
  move. *For Nooro:* "the sand answers every stroke with something".
- ***Okami* (Clover, 2006).** The Celestial Brush: time stops and you paint strokes on the world to cast powers (a
  circle makes the sun rise, a line cuts). *For Nooro:* the strongest precedent for stroke = spell = world change.

**The half-remembered gesture game** (`CREATION-ENGINE.md`: "which game it was is not known yet")

Candidates that cast by mouse- or touch-drawn shapes of varying difficulty: *Black & White* (Lionhead, 2001; spell
gestures by mouse, famous for mis-recognition); *Arx Fatalis* (Arkane, 2002; runes drawn with the mouse, combined
into spells); *Harry Potter and the Philosopher's Stone* (PC, 2001; trace a glyph, accuracy sets the result);
*Lost Magic* (Taito, DS, 2006; runes drawn with the stylus, combined); *Okami*; and recent small games shown in short
videos: *Counterspell* (Steam, an endless runner where you draw symbols, with harder symbols at higher difficulty)
and *Spell Casting* (Steam). A short-video clip from the last few years is most likely one of the small indie
titles; show the Founder a clip of each.

## Art and real-world phenomena

- **Sand animation (Kseniya Simonova and others).** Live drawing in sand on a lightbox: one scene wipes and
  becomes the next. *For Nooro:* the transitions between chroma scenes; draw, smear, redraw.
- **Tibetan sand mandalas.** Built grain by grain over days, then swept away and poured into water. *For Nooro:* the
  scene lifecycle and the Sandfall's meaning (sand returned to the world).
- **Chladni figures and cymatics.** Sand on a vibrating plate collects into the nodal lines of a sound. *For Nooro:* a
  physical law for "patterns are the vocabulary": a hum or a tone could shape the dunes (and a seed for the music
  thread in `IDEAS-LAYERS.md`).
- **Refik Anadol, data sculptures (*Machine Memoirs: Space*, 2021; *Melting Memories*, 2018; *Unsupervised*, MoMA
  2022).** Archives treated as collective memory and rendered as flowing pigment-like fields. *For Nooro:* the closest
  living artist to the memory-upload idea; also a warning about how quickly that look became a cliché.
- **teamLab.** Rooms of projected art that respond to visitors and never repeat. *For Nooro:* the Attended Garden.
- **Theo Jansen, Strandbeests.** Wind-powered creatures that walk on beaches, built to "live" on their own. *For Nooro:*
  the Shore: creatures that only exist at the wet edge.
- **Murmurations (starling flocks).** Thousands of agents, one shape. *For Nooro:* the grain-flow look of a wisp.
- **Moebius (Jean Giraud), *Arzach* and the desert comics.** Silent stories, vast deserts, small figures.
- **Zdzisław Beksiński.** Dystopian, cathedral-sized forms; the eerie half of "majestic and eerie".
- **Real fulgurites, whale-falls, desert varnish, singing dunes.** Singing (booming) dunes hum when sand avalanches:
  a sound for the Sandfall.
- **The method of loci (memory palace).** Memory attached to places in an imagined building. *For Nooro:* the RAM city
  and the Journal as a walkable space.

## Techniques worth knowing (for both the WebGL page and Unreal)

- **Falling-sand simulations.** *The Powder Toy*, Sandspiel (Max Bittker, Rust → WASM + WebGL, MIT-licensed, browser),
  and *Noita* (Petri Purho's GDC 2019 talk "Exploring the Tech and Design of Noita": chunked, checkerboard-parallel
  updates, rigid bodies made of pixels). *For Nooro:* a real grain layer under the chroma sand for the Sandfall and
  the Strata, rather than scripted paths.
- **Lenia (Bert Chan, 2019) and "particle life" (Jeffrey Ventrella's *Clusters*, and later variants).** Lifelike
  creatures emerging from a few continuous rules. *For Nooro:* combinatory creation without authoring: the base
  gestures set rule weights, the creature is found.
- **3D Gaussian splatting (Kerbl et al., SIGGRAPH 2023).** A scene stored as millions of coloured blobs, made from
  photos. *For Nooro:* the memory-upload fork's pipeline: photo(s) → splats → chroma grains. Single-photo depth models
  (e.g. Depth Anything) cover the one-photo case.
- **Wave function collapse (Maxim Gumin, 2016).** Local rules filling space consistently. *For Nooro:* the "casting
  moulds" step.
- **Motion matching and procedural gait.** For Bundle 3 ghosts; Unreal 5 ships a motion-matching system.

## How the new sources line up with Nooro's open questions

| Open question (from the Nooro files) | Sources that answer it |
|---|---|
| Does creation cost something? | Ende (each wish costs a memory); Le Guin (each wish goes wrong) |
| What is "will"? | *Stalker*'s Room (the innermost wish); Le Guin |
| The gesture set | *Okami*, *Arx Fatalis*, *Black & White* (pitfall: unreliable recognition), Arrival's circular logograms, Chladni |
| Combinations without a catalogue | *Infinite Craft*, Lenia / particle life, *Townscaper* |
| Ghosts and gestures | *Sky*, *Journey*, *Death Stranding* |
| Chroma scenes: imagining vs reliving | *Eternal Sunshine*, *Inside Out*, *Paprika*, *The Fall*, sand animation |
| Memory upload | *Solaris*, Anadol, Gaussian splatting, qntm's "Lena", *Inception*'s warning |
| Hearths, Painted pillars, Forward shadows | *Coco*, *The Neverending Story*, Borges's hrönir |

## Notes on certainty

Facts about the well-known works above are from general knowledge; the ones checked on the web for this note are
*Sky*'s spirit memories (fan wiki), *Infinite Craft*'s LLM combinations (Wikipedia), Sandspiel (its repo and
write-up), the *Noita* GDC talk (GDC Vault) and Anadol's *Machine Memoirs* (studio site). Release years are given
from memory and are worth checking before anything is published.
