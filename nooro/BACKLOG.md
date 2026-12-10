# Nooro: everything not done yet (collected 2026-12-10)

One list of every open Nooro item, gathered from the files earlier sessions left in the repo
(`nooro/*.md`, `nooro/unreal/*.md`, `tools/driver/specs/nooro-night/`) and the saved memory notes. The chats
themselves were not readable, so anything said in a chat and never written down is missing. Each item names
the file it comes from; that file holds the detail.

Status words: **open** (decided, not built), **kept** (the Founder kept the idea, nothing built), **proposal** (not
decided), **unknown** (planned somewhere this session cannot see).

## 1. Sound: the page has none at all

Every one of these waits for a first sound layer in `index.html` (Web Audio, generated, no files):

| What | From |
|------|------|
| The glass cold: a step is a click, a distant edifice rings | `ECOLOGY.md` part 5 |
| The thaw: the glass sings as it breaks (now only seen) | `ECOLOGY.md` part 5 |
| The tempest: thunder, the sea; the ice cracking | `ECOLOGY.md` part 5 |
| Edifices: a hum in a key of their own on a still day | `ECOLOGY.md` part 4 |
| Singing (booming) dunes: a sound for the Sandfall | `MEDIA-SOURCES.md` |
| Chladni figures: a hum or tone that shapes the dunes | `MEDIA-SOURCES.md` |
| The whale song (now a toast and a lift, no sound) | `index.html` |
| Music as an idea thread | `IDEAS-LAYERS.md` (home PC only) |
| Ghosts stay silent on purpose | `CHROMA-SCENES-AND-GHOSTS.md` (a rule, not a gap) |

## 2. Weather and climate

| Item | Status | From |
|------|--------|------|
| Footprints that crack in the glass cold (the page has no footprints yet) | open | `ECOLOGY.md` 5 |
| Cut dune faces that show the glass layers side-on (the dunes are too gentle now) | open | `ECOLOGY.md` 5 |
| Rain and spray in the tempest | open | `ECOLOGY.md` 5 |
| Vignette objects really frozen into the ice (now dark shapes) | open | `ECOLOGY.md` 5 |
| What floats on the tempest's sea; what is left after it | open | `ECOLOGY.md` 5 |
| Places in different weather at once (fronts you walk through; now one weather for the whole realm) | open | `ECOLOGY.md` 5 |
| The rest of the weather wheel: Kindling, Shimmer, Hush, the six poles, the two paradoxes, the Clear | proposal | `WEATHER-WHEEL.md` |
| Moving the page's climate to the three fields of the wheel (temperature, air, tension) | proposal | `WEATHER-WHEEL.md` |
| Whether weather and the creation engine meet (can a gesture call a wind?) | open question | `ECOLOGY.md` |
| Weather in Unreal (P3d) | open | `unreal/SETUP.md` |

## 3. The ecology (`ECOLOGY.md`)

| Item | Status |
|------|--------|
| The seven roles: murmur, dust devil, rumour, carrier, kite, remora, gleaner | kept (2026-12-10), none built |
| The actors' rules (never morph / never idle, the root strand, dull silver until cast) | proposal |
| The object kit (~40 objects × 6 states) and the vignette grammar; the first five vignettes | proposal |
| The edifices (built ideologies as glass mechanisms on the horizon); how many, whether reachable | proposal |

## 4. Ideas from the negative space (`IDEAS-NEGATIVE-SPACE.md`)

Built: 3 Drift, 4 Ascension, 5 Fulgurite, 6 Sandfall. **Kept, not built (15):** 1 the Strata, 2 the Water Table,
7 the Attended Garden, 8 the Keepers, 9 Hope cairns, 10 Forward shadows, 11 Hearths, 12 the Other walker, 13 Burrs,
14 Painted pillars, 15 Question wells, 16 the Shore, 17 Ashfields, 18 Salt, 19 Pops. Each still needs its Codex
law, Ideas switch, key and Unreal phase. The file also says to merge it into `IDEAS-LAYERS.md` at home.

## 5. `IDEAS-LAYERS.md` (on the home PC only, never committed)

Its unbuilt threads, as `IDEAS-NEGATIVE-SPACE.md` lists them: number threads, primes, infinities, nations, markets,
myth moons, music, the internet, science. The file itself, the other home-only nooro notes and the Archive entry
still have to come into git (memory note, 2026-12-08).

## 6. Chroma sand, scenes, ghosts, memories (`CHROMA-SCENES-AND-GHOSTS.md`)

| Item | Status |
|------|--------|
| Bundle 2: chroma scenes (scene grammar, imagining vs reliving, a library of five, colour-follows-focus, the 25 % rule) | planned |
| Bundle 3: ghosts (15-joint chroma bodies, gesture clips, snippets, crossings) | planned |
| The lake example's forming order (big movement, soft shapes, casting moulds, actor strands) as the engine for every scene | planned |
| Uploading memories into Nooro: its own session, design to land in `MEMORY-UPLOAD.md` (not written) | open fork |
| Chroma sand's water-like phase (Solaris) | unknown: Nooro night part 03 |

## 7. The creation engine (`CREATION-ENGINE.md`)

| Item | Status |
|------|--------|
| The "will" session, before anything is fixed | open, first |
| The base gesture set; whether creation costs something | open |
| Stage 1: recogniser, words, seeded generator (`nooro/creation/`) | unknown: Nooro night parts 04–05 |
| Ghosts teach gestures (vocabulary design) | unknown: Nooro night part 06 |
| Stage 2 (results as data) and stage 3 (Unreal) | open |

## 8. The Nooro night (2026-12-09 → 10, travel laptop)

Planned in `tools/driver/specs/nooro-night/`: 01 Akashic Records check in a real browser, 02 the land as a cellular
automaton (`nooro/land/`), 03 chroma water, 04–05 creation engine stage 1, 06 ghost vocabulary, 07 Unreal plan.
**None of its output is in GitHub** (no `nooro/land/`, no `nooro/creation/`), so whether it ran, and how far, is
unknown from here. Its morning briefing on the laptop says.

## 9. Unreal (`unreal/SETUP.md`, `DUNES-BUILD.md`, `RAM-CITY.md`)

| Item | Status |
|------|--------|
| Fix the laptop's display driver (frames go through the Microsoft Basic Display Adapter, ~4 fps), then decide Lumen | open, first |
| Try F (free flight) and I (Ideas panel) in play; tune the ripple and the fog | open |
| `NooroIdeas` switches exist but nothing reads them yet | open |
| P2 pillars · P3 wisps, storms, knots · P3b chroma · P3c scenes and ghosts · P3d climate · P4 whales · P5 the Fifth, the Field, eddies, the dream · P6 underfoot, daydreams, Journal · P7 the RAM city · P8 the creation engine | open, in that order |

## 10. Smaller loose ends

- The Akashic Records are always one commit behind (by design, `records/README.md`).
- The page exposes `window.__nooro.CL` (the climate) for tests; harmless, but say so if it should go.
- `MEDIA-SOURCES.md` holds many "For Nooro" mechanisms not yet taken up; with the Founder's weights it is the place
  to pick from, not a to-do list.
