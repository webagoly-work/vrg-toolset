# Létesítmény, side view (Metszet)

The facility cut open from the side. It is a monitor first: who works, where, on what, and who waits for you, read from the light in
the rooms before any word is read. It is also meant to be pleasant to look at for an hour.

Written before the drawing (2026-12-24, Vista, B1). What was looked at: `INSPIRATION.md`.

## 1. The look

**One drawn section, not a grid of boxes.** Soil, a ground line, a low building above, and rooms below whose height and width come
from their work. The cut (slabs, walls) is the heaviest thing; rooms are lit dioramas behind it; furniture has the finest line.

- **Light says "in use".** A room nobody works in is dark but readable. When a session is in it, its own lamps come on. So from far
  away the building shows the night's work as lit windows.
- **Depth** comes from a shallow box behind the cut: back wall, a strip of floor, side walls falling away, darker corners.
- **Lines:** cut edge 1.4, room edge 0.9, furniture 0.6, texture 0.35 (in world units; a person is 40 units tall, 1 m is 23).
- **Colour of the rooms** is muted and belongs to a division (walnut, steel, plaster, concrete). **Bright colour is only for states.**
- **Dark** is the building at night, **light** is the same building by day on paper-coloured walls.

### States, the same everywhere

| State | Colour | Mark | Shown by |
|---|---|---|---|
| works, thinks | blue | open ring (turning while a tool runs), three dots | lamp over the room, mark over the head |
| waits for you | amber | triangle with a bar | the same, and the person faces you with a hand up |
| done | green | tick | the same |
| archived (rests) | grey | small box | the person sits in the lounge, the room goes dark |
| failed / stalled | red | cross / hourglass | the same |

## 2. Divisions and rooms

The six floors of `levels.json`, and the look workshop taken out of the Cradle as a division of its own, because its work looks
different. Every room has one *focus*: what kind of sub-task its interior is made for. A session gets the room of its division whose
focus is nearest to what it has been doing.

| Division | read | write (desk) | run | talk (comm) |
|---|---|---|---|---|
| **Felszín** (rendszer) | | Asztal-stúdió | Készülékműhely | Fogadó |
| **Tervezés** (munka) | Árazó | Rajzterem | Anyagraktár | Ügyféltárgyaló |
| **Alkalmazások** | Térképterem | Mérőállomás | Meteorológia | Posta |
| **Viselkedéslabor** (dev:ai, dev:hw) | Megfigyelő | Elektronika | Próbapad | Hangfülke |
| **Bölcső** (dev:knowledge) | Könyvtár | Városmakett | Gömbterem | Előadó |
| **Mélyszint** (dev:infra, dev:repo) | Trezor | Szerszámműhely | Szerverterem | Kapcsolóközpont |
| **Látvány** (dev:look) | | Műterem | Makettműhely | |

**The atrium and the rooms around it** are not divisions. They light up only when that kind of work runs:

| Area | For |
|---|---|
| Nagyprojekt-csarnok (the atrium floor) | one session with many helpers, or a workflow |
| Mélykutatás (the deck in the atrium) | deep research: mostly the web, or a research tag |
| Torony (the glass room under the skylight) | the orchestrator |
| Kísérleti csarnok | trying something out: spikes, prototypes, benchmarks |
| Laboratórium | experiments with a method: evals, measurements, comparisons |
| Tiszta tér | sessions with a special requirement |
| Előhívó | artifacts: pages being made and published; a new print is hung for each |
| Vitaterem | sessions whose agents talk to each other |
| Elkülönítő 1–6 | parallel but isolated sessions, one to a cell |
| Pihenő | sessions that finished a while ago |

## 3. Data

- `Facility/side/layout.json` (`vrg-facility-side` v1): divisions, floors, lifts, and one record per room: where it is, how big, its
  kind, its focus, its seed.
- A room's *kind* is one drawing function. A new room is one record and one function; nothing else changes.
- Which session goes where is a table of rules in one file, `assign.js`, used by the page, the demo and the tests alike.

*(Sections 4 to 8 are written as the batches land: the area rule, the trigger table, performance, the builder, what is weak.)*
