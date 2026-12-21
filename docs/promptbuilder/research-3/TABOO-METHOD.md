# Research 3: The Taboo writing method, read as a recognition problem

*PromptBuilder research program, 2026-12-21. Source: SCP Foundation, "Taboo" (https://scp-wiki.wikidot.com/taboo, CC BY-SA 3.0).
Short phrases from it are quoted below as analysis examples, with attribution.*

## 1. What the article does

The article's containment rule turns its own text into the experiment. The forest and everything in it may not be named. It may
only be described, and **each description must differ from the last one**. The page colours each description by what it refers to:
green for the forest, blue for the well, brown for the path. The colours are what let a reader keep track.

That colouring is a **gold coreference annotation**. Each colour is one entity. Each highlighted span is a mention. The text
around a span is the context that resolves it. The article is a hand-labelled example of the exact task we want a program to do:
given a description that never names the thing, say which known thing it is.

## 2. The kinds of description (a taxonomy built from the article)

| Kind | How it refers | Example from the article | How a reader resolves it | Difficulty for a program |
|---|---|---|---|---|
| **K1 hypernym + attribute** | a category noun and one property | "a single dirt path", "a dilapidated brick well" | category plus the property that only one thing has | easy: head noun → type, modifier → attribute |
| **K2 synonym chain** | the head noun changes each time | forest / woods / realm / world / wilderness / terrain; path / route / road / trail | all the nouns are in one meaning field | medium: needs a synonym/hypernym lexicon or embeddings |
| **K3 the name's absence** | the missing name becomes the attribute | "the unnamed world", "the woods which have no name" | a property stated in the text itself | medium: the attribute must be learnt from the context |
| **K4 deictic / anaphoric** | points back at a mention | "said route", "this anomalous location", "the SCP in question" | the most recent salient thing of that category | easy *if* there is a discourse state: the session's anchors |
| **K5 functional / relational** | what it does or where it stands | "the trail which subjects tread", "the place where they began" | the thing's role in the scene | medium–hard: verb → function profile |
| **K6 evaluative / role** | its status | "the sole safe road", "the mandatory trail" | a role stated earlier ("the only way to traverse…") | hard: needs facts from earlier text |
| **K7 figurative** | a consequence or an image | "the forest found in chimneys" | a fact from far away in the text (flora appearing indoors) | hardest: needs world or document knowledge |

Stylistics names for the family: *periphrasis* (circumlocution), *antonomasia* (an epithet in place of a name), and *kenning* (a
compressed figurative description, K7). The method/tooling notes in [SOURCES.md](SOURCES.md) give the literature.

## 3. Why a reader never gets lost: the cues

1. **Category consistency.** The head noun (forest, woods, realm) fixes the type. Only one entity of that type is in play.
2. **Discourse salience.** A description points at something already on stage. "Said route" works only because a route was just
   mentioned.
3. **Uniqueness of the attribute.** "Single", "sole", "only" tell the reader the attribute picks out exactly one thing.
4. **Accumulated facts.** Each sentence adds properties to an entity's profile, and later descriptions draw on that profile
   (K6, K7). The reader learns new ways to refer to the thing while reading.

Cue 4 is the "learning" the Founder asked for. A recogniser that keeps a **profile per entity**, adds to it as facts arrive, and
matches descriptions against profiles does what the reader does.

## 4. What this means for VRG prompts

The Founder's prompts do the same thing without trying to. Today the Előszűrő recognises a thing only by its name or a word from
its name (see `Prefilter/README.md`, "How it decides"). A prompt that describes the thing instead scores as *unsure* or
*independent*, and the session starts without its context.

The examples below are hypothetical. They show what each kind would look like in VRG prompts; Research 3 did not measure them.

| Kind | Hypothetical VRG prompt | Means |
|---|---|---|
| K1 | „a réteges térkép keresője üres” | VRG Stack (Rétegverem) |
| K2 | „a gráf / a térkép / a verem” used for the same thing within a session | VRG Stack |
| K4 | „az előbbi menüben a P nem nyílik” | the START launcher, named earlier in the session |
| K5 | „amivel a telefonon rajzolok, az lefagy” | Sketcher |
| K5 | „a bejárati ajtó registry-je” | START (CLAUDE.md calls it the front door) |
| K6 | „a mentős menü 6-os pontja” | BACKUP (off-site) |
| K7 | „a kódból épült város” | Kódváros |

**Domain trap.** The VRG world is also an electrical-installation world. Words like *doboz, kör, réteg, térkép, ág, kapu, verem* are
everyday words there too: a junction box, a circuit, a layer of a plan. Direct matching already guards against this
(`genericTech`, the common-words list). A description matcher has to be stricter still: it needs a category *and* a distinguishing
attribute, never a bare noun.

## 5. Two directions, one model

- **Recognise:** description → entity. This is the reverse-dictionary / entity-linking direction, and it is what the Prefilter needs.
- **Generate:** entity → many different descriptions. This is the article's own rule ("vary each time") and the definition-modelling
  direction. It builds the **test set** and the **training variants** for each entity. A recogniser is only proven by descriptions
  it has never seen.

The design ([DESIGN.md](DESIGN.md)) uses both directions.
