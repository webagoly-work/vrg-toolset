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
- Which session goes where (section 4) is a table of rules in one file, `assign.js`, used by the page, the demo and the tests alike.

## 4. Who sits where

The first rule that says yes wins. `sig` is what the last 40 tool calls were. The room's card shows the reason in words.

| Rule | Goes to |
|---|---|
| a tag: `#kutatás` in the session's name or Dev Night tags, or *Helye* set on its card | that place, always |
| finished more than ten minutes ago | Pihenő |
| orchestrator | Torony |
| made or published an artifact lately | Előhívó |
| its helpers message each other, or the name says council or debate | Vitaterem |
| four or more helpers at once, or a workflow, or the name says grand project | Nagyprojekt-csarnok |
| at least 4 web calls and 40% of the last calls, or the name says research | Mélykutatás |
| the name says special | Tiszta tér |
| the name says eval, measurement, benchmark | Laboratórium |
| the name says experiment, spike, prototype | Kísérleti csarnok |
| runs without a person (headless) | Elkülönítő |
| touches the files of a division | that division, the free room whose focus fits its work |
| nothing known yet | Felszín |

A new area must hold for 45 seconds before anybody moves, and nobody changes rooms inside a division sooner than 150 seconds. When a
division is full, a session in a worktree of its own sits alone in a cell; anyone else shares the emptiest room.

## 5. What sets something in motion

Nothing moves without a cause in the data, except quiet light: steam over a mug, fish, a clock. This table is `TABLE` in
`Facility/side/triggers.js`, and a test keeps the two the same.

<!-- triggers -->
| Event | What moves | How long |
|---|---|---|
| új munkamenet | a kapunál fehér fény, belép egy alak, lifttel és folyosón a szobájába megy; a generátortól áram fut oda, és felgyullad a lámpa | amíg odaér |
| a munkamenet eltűnik | az alakja kisétál a kapun, a szoba elsötétül | amíg kiér |
| munka kezdődik egy sötét szobában | áramlökés a generátortól a szobáig, utána fény | 1,1 mp |
| segéd indul | a megbízás a kapcsolóközpontba megy, a liftből szürke kezeslábasban jön a segéd, lappal a kezében | amíg odaér |
| segéd végzett | lappal a vezetőjéhez megy, a jelentés befut a kapcsolóközpontból, aztán a lifttel elmegy | 4–8 mp |
| üzenet két munkamenet között | boríték fut a hírközlési vezetéken a feladótól a címzettig, és megjelenik a feje fölött | 2–6 mp |
| a felhasználó kérést ír | boríték fut a fogadótól a szobáig | 2–5 mp |
| fájlt ír | kis kapszula a csőpostán a trezorba | 2–6 mp |
| commit | nagy réz kapszula a trezorba, a szobában COMMIT tábla | 4–6 mp |
| artifact megjelenik | új kép kerül az előhívó zsinórjára, fehér kapszula megy a trezorba | 4–6 mp; a kép marad |
| tesztek lefutottak | tábla ereszkedik le a mennyezetről: zöld pipa vagy piros kereszt | 5 mp |
| a kontextus tömörítése | az eldobott rész lefolyik a csatornán a gépházba; minél több, annál hosszabb | 4–10 mp |
| rád vár | az alak feléd fordul és felteszi a kezét; az ajtó fölött borostyán lámpa, lassan erősödik és halkul | amíg vár |
| kész | az alak kihúzza magát, zöld pipa fölötte; a fény lejjebb megy | tíz percig |
| régen kész | átsétál a pihenőbe és leül | amíg új kérést nem kap |
| hiba | piros lámpa az ajtó fölött, a tűzivíz-vezeték piros a szobáig, az alak leroskad | a következő válaszig |
| elakadt | mint a hiba, de homokórával | amíg új sort nem ír |
<!-- /triggers -->

With reduced motion nobody walks and nothing travels: figures appear in their place, the marks stand still, the boards are simply there
for their five seconds, and arrows on the lines show the direction.

## 6. The service lines

Every floor has its own void under the raised floor and one over the ceilings below; two risers join the floors. The lines are routed
from the layout, so a room that is moved takes its taps along. Each type has its own lane, form and thickness, so types are told apart
without colour. Quietly visible in the normal view; **Gépészet** (key S) fades the walls, lights the lines, lists the amounts and has a
switch for each type. A click on a line says what runs there now: from, to, how much, and what it is measured from.

<!-- lines -->
| Line | Carries | Measured from | Hub |
|---|---|---|---|
| **Hírközlés** (Communication) | megbízás a segédeknek, jelentés vissza, üzenet munkamenetek között, kérés a felhasználótól | segédek naplói, beérkezett üzenetek és kérések a naplóban | Kapcsolóközpont |
| **Áram** (Electrical) | a frissen elhasznált tokenek energiája a generátortól a szobák fényéig; ahol parancs fut, vastagabb | usage: input, új gyorsítótár és output, utolsó két perc; Bash, PowerShell, Monitor hívások, amelyekre még nincs válasz | Gépészet |
| **Előremenő víz** (Water supply) | beolvasott kontextus | usage: input + új gyorsítótár, utolsó két perc | Gépészet |
| **Visszatérő víz** (Water return) | megírt kimenet | usage: output, utolsó két perc | Gépészet |
| **Csatorna** (Drainage) | összetömörített, eldobott kontextus | tömörítés bejegyzés a naplóban | Gépészet |
| **Szellőzés** (Ventilation) | webes és MCP-forgalom a házon kívülre és vissza | WebSearch, WebFetch és mcp__ hívások, utolsó két perc | the surface |
| **Csőposta** (Pneumatic tube) | megírt fájlok, commitok, artifactok az irattárba | Edit, Write, git commit, artifact hívások | Trezor |
| **Tűzivíz** (Fire line) | hiba és elakadás | API-hiba, és munkamenet, amely 12 perce hiába vár a modell válaszára | Gépészet |
<!-- /lines -->

- A rate (tokens a minute, web calls a minute) is the average of the last two minutes and runs as dashes. A single thing (a message, a
  file, a commit, a compaction) is one shape that travels once.
- A line with nothing in it stands dry. In live mode nothing is invented; the demo says *Bemutató* and *kitalált*.
- Only kinds, counts, sizes and directions are shown. No message text, no command, no prompt.

**Not measured, so not drawn as flow:**

- output that was thrown away without a compaction (a rewritten draft, a cut tool result): the logs do not mark it;
- the size of a message or a web page: only that it happened;
- how long a server or a background program keeps running after its command has returned: only commands without an answer yet count;
- who sent a message, when the log does not name a session that is in the building: the envelope then comes from the Kapcsolóközpont.

### The generator

The machine hall (Gépészet) on the deepest floor. The flywheel turns with the fresh tokens a minute of all sessions together: new
input, what is written to the cache, and output, smoothed over about two seconds. No tokens: it stands. The five cabinets give the
figures: in, to the cache, out, together, and running commands. What is read again from the cache is many times more and cheap, so it
has a loop of its own between the two tanks and does not turn the wheel. A click on the hall gives the table per session.

The power goes up the risers to the rooms that use it, and a room's lamps are as bright as its own session is busy: `0.42 + 0.58 × (1 −
e^(−r / 14000))`, where r is input + cache writes + 4 × output a minute. So the building fills with light from below when work picks up.
Brightness is never a state; states are marks and the lamp over the door.

## 7. How much work it is

Measured on 2026-12-24 in a headless browser at 1920 × 1080 with invented sessions; share of one processor core.

| Situation | Main thread, graphics card (GTX 1050 Ti) | Main thread, no graphics card |
|---|---|---|
| 20 sessions, whole building | 21% | 70% |
| 9 sessions, whole building | not measured | 55% |
| 20 sessions, service view | not measured | 74% |
| 20 sessions, reduced motion | not measured | 15% |
| empty building | not measured | 0.6% |
| page hidden | not measured | 0% |

The script needs 3 to 5 ms for a picture. How it stays there: the building is one bitmap, drawn again only when the camera, a light or the
theme changes; each room is kept as two bitmaps, lit and dark; only what moves is drawn each time, at most thirty times a second (twenty when nobody walks); from far
away the moving parts inside rooms are painted ten times a second; with nothing moving the page draws once a second, and hidden not at all.

## 8. Changing the building

**Szerkesztés** (key E). Drag a room to another floor or wing, pull its outer edge or its top to make it wider or higher; the
neighbours give way. The panel renames it, gives it to another division or area, sets its focus, removes it, or builds a new one
with any movable interior. With a room chosen, the arrow keys move it and Shift with left or right makes it wider or narrower. Ctrl+Z and Ctrl+Y undo and
redo a hundred steps.

- **What can not move:** the shafts, what stands between them (the atrium and its rooms, the machine hall), and the lobby. Two rooms
  can move but not be removed, because a line starts there: the Trezor and the Kapcsolóközpont. A division or an area keeps at least one room.
- **A change that does not work is refused, with the reason in words.** `check()` in `Facility/side/plan.js` asks of every plan: does
  any room overlap another, a shaft or the service space above it, can a person walk to every room, and does every line reach it. The rooms of a wing
  always stand wall to wall from the shaft outwards, so no gap can appear.
- **Where it is kept:** in this browser, at once. *Fájlba* writes `vrg-letesitmeny-alaprajz.json`, the same format as
  `Facility/side/layout.json` (`vrg-facility-side` v1), so a plan can become the built-in one by putting it there and running
  `node Facility/build.js`. *Fájlból* reads one; a foreign format, another version or another structure is refused. A file brings rooms only.
- If the built-in structure changes later, a kept plan that no longer fits is not used, and the panel says so.

## 9. Pictures

In `docs/facility/shots`, all with invented sessions: the whole building at night (`00`), by day (`01`), the service view (`02`), the
edit mode (`03`); the divisions (`10` to `16`); the atrium and the special areas (`20` to `28`).

To look around without a server: open `Facility/dist/vrg-facility-side.html?demo=20`, or `?demo=all` for somebody in every room. Other
switches: `theme=day`, `service`, `calm`, `room=<id>`.

## 10. What is weak

- **Without a graphics card it is heavy:** about 70% of one core with 20 sessions on a full HD screen. Reduced motion is the way out there.
- **Which place a session gets is a guess** from its name, its files and its tools. A session that works on two divisions sits in the one it
  touched most. The card says why, and *Helye* or a tag corrects it.
- **Who sent a message is not always known.** The log of the receiver names the sender only sometimes; then the envelope starts at the
  Kapcsolóközpont.
- **"Failed" is only an error of the model's service** written in the log. A failed command or test shows in the list of events and on the
  board in the room, but the session stays blue: it usually goes on and fixes it.
- **The room's height is short for long names:** from far away a long session name is cut; the list and the tooltip have it whole.
- **In a window narrower than about 1000 pixels** the names in small rooms are cut or gone, and only the state mark stays; the panel of the
  edit mode covers part of the building there.
- **On the edit mode:** shafts, the atrium and the machine hall can not be moved; a plan is kept per browser, not shared; a new room can only
  have an interior that already exists.
- **One look per kind of work:** the interiors change with use (screens, prints, boards), but not with the project a session works on.
- **Sound, history and playback do not exist.** The page shows now; what happened an hour ago is only in the list of the last events.
