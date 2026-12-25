# Nooro: putting memories into the realm

Design drafted 2026-12-09 in a cloud fork (branch `ccr-2466c7e9-llfitq`). **Not built; no code until the Founder
approves this design.** Builds on the chroma scenes and ghosts plan in `CHROMA-SCENES-AND-GHOSTS.md`.

The Founder's ask: *"some mechanism where users could upload memories of any kind and put them into Nooro, and in
turn it gets saved and expressed in a certain form in there."*

## Decisions (the Founder, 2026-12-09)

| # | Question | Decision |
|---|----------|----------|
| 1 | Who uploads | **Only the Founder, on their own device.** The format leaves room for invited people with their own copy later. |
| 2 | Kinds | **Text, photo, place, voice** in v1. Video later (a few stills plus the sound). |
| 3 | What leaves the device | **Nothing by default.** Opt-in, one memory at a time and asked every time: Claude reads that memory and helps shape it. |
| 4 | Storage | **IndexedDB in the browser plus an exported file** the Founder keeps. The file is the real copy and carries memories between devices. No server. |
| 5 | How the form is picked | **Always automatic.** Nooro decides by its rules, with no choice: the form is a surprise. |
| 6 | The original | **Kept privately**, shown only on request. Per memory, *let the sand keep it* discards the original and leaves only the form. |
| 7 | Over time | **Fades; revisits restore it.** A memory never deletes itself. |
| 8 | Found, shared, forgotten | **Found** through the Journal and by walking. **Shared** by exporting one memory as a file (no sharing inside Nooro). **Forgotten** on purpose, as a sandfall that truly deletes it. |

## 1. The flow, from upload to manifestation

1. **Offer.** A new button and key, *Remember* (M), opens a quiet panel. The Founder drops in one item: types a
   text, picks or takes a photo, records up to 60 s of voice, or names a place. One memory can hold several items
   (a photo with a line of text, for example).
2. **Three soft questions, all skippable.** These are inputs, not a choice of form (decision 5):
   - *Who was there?* No one · one person · a few · many.
   - *How does it sit with you?* Warm · joy · longing · grief · still waiting for it · ordinary.
   - *When, roughly?* A year, or "long ago" / "recently".
3. **Cleaning, on the device.**
   - Photos lose all EXIF metadata, GPS above all. They are re-encoded as JPEG with the long side at most 1600 px.
   - Voice is kept as Opus/WebM, mono, up to 60 s.
   - A place is stored as the name the Founder typed. Coordinates are stored only if typed in by hand, rounded
     to 3 decimals (about 100 m). Nooro never asks the browser for the current location.
4. **Reading, on the device.** Simple signals with no AI, no network and no library that phones home:
   - the photo's dominant colours (5-colour palette), brightness, and whether it is mostly sky, interior or ground
     (rough luminance bands);
   - word count and keywords in the text (a small built-in list: table, door, window, bed, swing, boat, sea,
     kitchen, garden, road, snow…);
   - the voice's loudness envelope: tempo and pauses only, never the words.
5. **Optional: ask Claude (opt-in per memory).** A clearly marked checkbox, off every time: *"Let Claude read this
   memory to shape it. The text and photo leave this device for this one request."* Voice is never sent. Claude
   returns the same signals plus a scene layout (primitives and keyframes, the scene grammar of Bundle 2). It never
   picks the form; that stays with the rules. Nothing Claude returns is stored except the layout.
6. **The rules pick the form** (section 3). This is deterministic for a given memory, with ties broken by a hash of
   the memory's id, so it is a surprise but the same each time it is read.
7. **Placing.** The form gets a spot in the realm that suits it (hollows in low ground, hearths near clusters,
   scenes near hearths and grief hollows as Bundle 2 says, finds off the path), chosen from the id hash. It stays
   there.
8. **Manifestation.** The first time, Nooro takes the traveller there. The grains rise silver and form the memory,
   following the forming order in `CHROMA-SCENES-AND-GHOSTS.md`: the big movement, then the soft surroundings, then
   the casting moulds filling, then strands for whatever moves.
   - Two rules from that file apply as written: *colour follows focus*, and *amorphous, incomplete, uneven* (detail
     concentrates in 25 per cent).
   - The memory's own colours (the photo's palette) are the "true colour" its focused parts reach briefly.
   - The Journal gets an entry: *remembered · <a short title>*.

   A memory is given, not cast. It does not go through the creation engine's strokes (`CREATION-ENGINE.md`), though
   it uses the same results grammar for its scene.
9. **Saved.** The memory goes into IndexedDB at once. A banner reminds the Founder to export the file when there are
   memories not yet in an export (section 2).

## 2. The stored format: `nooro-memory`, version 1

One format serves both the full export and a single shared memory: a file holds a list of memories, and a shared
memory is a list of one. Extensions: `*.nooro-memory.json`.

```json
{
  "format": "nooro-memory",
  "version": 1,
  "exported": "2026-12-09T18:40:00Z",
  "memories": [
    {
      "id": "m-7f3a9c2e",
      "title": "Grandmother's kitchen",
      "created": "2026-12-09T18:31:12Z",
      "when": { "year": 1998, "approx": true },
      "who": "one",
      "feel": "warm",
      "items": [
        { "kind": "photo", "mime": "image/jpeg", "data": "data:image/jpeg;base64,...", "w": 1600, "h": 1200 },
        { "kind": "text", "text": "She always left the window open a crack." },
        { "kind": "voice", "mime": "audio/webm;codecs=opus", "data": "data:audio/webm;base64,...", "sec": 41 },
        { "kind": "place", "name": "the old house, Pécs", "lat": null, "lon": null }
      ],
      "released": null,
      "signals": {
        "palette": ["#c9a46a", "#5b6e7a", "#e8e2d4", "#3a2f28", "#9aa7a0"],
        "light": 0.62, "zone": "interior",
        "words": ["kitchen", "window"], "voiceTempo": 0.4,
        "askedClaude": false
      },
      "form": {
        "type": "scene",
        "variant": "kitchen-table",
        "mode": "reliving",
        "gesture": null,
        "layout": null,
        "seed": 2840117731
      },
      "place": { "x": 412.7, "z": -1180.3 },
      "vivid": { "value": 1.0, "lastVisit": "2026-12-09T18:31:12Z", "visits": 1 },
      "rulesVersion": 1
    }
  ]
}
```

Field notes:

- `items[].data` holds the original as a data URI. In IndexedDB the originals are kept as Blobs in a separate
  object store, keyed by memory id and item index; they become data URIs only in an export.
- `released`: when *let the sand keep it* was chosen, this is that date, and every `items[].data` / `text` is
  removed, leaving `kind` only. `signals`, `form` and `place` stay, so the form still shows.
- `form` is what the rules decided, stored so that a later change to the rules (`rulesVersion`) never silently
  turns an old memory into something else.
- `form.layout` is a scene layout, only when Claude was asked or a library scene was adapted. Otherwise `null`, and
  the `variant` names a scene from the Bundle 2 library.
- `vivid` is described in section 5.

**The reader** (in the page, and in the Unreal importer the same way):

- It refuses the whole file, with a plain message, when `format` is not `"nooro-memory"` or `version` is not a
  number it knows (only `1` now). A newer version says *"made by a newer Nooro"*; it never guesses.
- Within a known file it checks each memory (id, items, form type in the known list) and skips a broken one with a
  note, rather than losing the file.
- Unknown extra fields are kept and written back untouched, so a newer Nooro's additions survive a round trip
  through an older one.
- On import, a memory whose `id` already exists keeps the one with the later `vivid.lastVisit`. A memory
  forgotten on this device is not brought back unless the Founder confirms (see section 6).

The page's own stores keep the existing pattern: `nooro.ideas` and `nooro.journal` in localStorage, now plus an
IndexedDB database `nooro` with stores `memories` (the JSON above minus the originals) and `originals` (Blobs).

## 3. From a memory to a form (the rules, version 1)

The first rule that matches wins. The id hash picks between equal options.

| # | When | Form | What is seen |
|---|------|------|--------------|
| 1 | feel = **grief** | **Grief hollow** | a hollow shaped like the person or thing that is gone; if `who` is someone, a ghost comes now and then and kneels at its edge |
| 2 | feel = **still waiting for it** | **Hope cairn** | a mound that grows while the wait goes on; the Founder can later mark it *it came* (it becomes a small hearth) or *it never came* (it settles into a hollow) |
| 3 | who = a few / many, and feel = warm or joy | **Hearth** | a small warm circle; a crossing of two or three ghosts sharing one gesture plays there now and then |
| 4 | who = one person, or a voice item is present | **Ghost gesture** | one ghost plays the memory's gesture: joy → arms thrown up or a few dance steps; warm → embrace or wave; longing → reach, or turn back; ordinary → sit and wait. The voice's tempo sets the gesture's pace; the voice itself is never played in the world (ghosts are silent) |
| 5 | a photo or a place, with no one in it | **Chroma scene, reliving** | the scene forms whole, replays its short motion a few times, then sifts back; the variant comes from the keywords (kitchen-table, doorway, swing, boat, bed-and-window) or else from the photo zone (interior → a room, sky/ground → an open landscape) |
| 6 | text only, at most 8 words, or a number | **Underfoot find** | a word in a glassy bubble (words left unsaid) or a half-blurred number (forgotten numbers) |
| 7 | anything else | **Chroma scene, reliving** | as rule 5, from the library by hash |

Every form takes the photo's palette, when there is one, as its chroma tint. A memory with no photo takes a palette
from its feeling.

Why automatic still feels personal: the three soft questions and the content steer the rules, and the hash only
breaks ties. The same memory always comes out the same, but the Founder does not see the decision before it
appears.

## 4. Seeing a memory again

- **In the world.** Walking near a memory's spot plays it, as the underfoot finds do now. A ghost gesture or a
  scene plays when the traveller is within about 60 m, then rests until the traveller comes back.
- **The Journal (J).** A new *Memories* tab lists them by title and form, with how vivid each is. *Go* flies the
  traveller there. *Original* opens the private view (photo, text, a play button for the voice), unless released.
- **Nothing is shown off the device.** On a shared screen, the Hide key (H) also hides the Memories tab and closes
  the original view.

## 5. Fading and restoring (decision 7)

- `vivid.value` runs from 1.0 down to a floor of 0.15, with a half-life of 90 days without a visit. It never
  reaches 0, and fading never deletes.
- A visit (playing it in the world or opening it from the Journal) adds 0.3, capped at 1.0, and resets
  `lastVisit`.
- Fading drives the 25% rule's decay: as `vivid` drops, the decay levels of the parts outside the top quarter rise
  toward their maximum, and the top quarter itself shrinks to fewer parts.
- What fading looks like: fewer grains and a paler chroma. In reliving scenes each loop drifts further from exact,
  and details go first. A ghost becomes faded more often than corporeal. A hearth burns lower. The original is
  never changed.
- Numbers to tune after the first build: the half-life, the floor, the restore amount.

## 6. Sharing and forgetting (decision 8)

- **Export all:** *Journal → Memories → Export* writes `nooro-memories-YYYY-MM-DD.nooro-memory.json`. The banner
  from step 9 goes away until the next new memory.
- **Share one:** the same, from one memory's entry, gives a file holding only that memory. A released memory
  exports without its original.
- **Import:** opening a file merges it (see the reader). With only one uploader in v1, this is how memories reach
  the Founder's other devices.
- **Forget on purpose:** from the memory's entry, with a confirmation that names it (*"Forget 'Grandmother's
  kitchen'? This cannot be undone here."*). Its form plays a sandfall and its sand streams away downwind. Then the
  memory and its originals are deleted from IndexedDB. Its id goes on a small `forgotten` list (ids only, nothing
  else), so a later import asks before bringing it back. An exported file the Founder kept is not touched: that is
  their copy.
- **Let the sand keep it** (decision 6): from the same menu, with a confirmation. The originals are deleted and the
  form stays.

## 7. Privacy

A real person's memories are private data. The rules:

- **Local-only by default.** No server, no telemetry, no analytics. The page makes no network request with memory
  content except the opt-in Claude request in step 5, and that one only after its checkbox is ticked for that
  memory.
- **What the opt-in sends:** the memory's text and photo (already EXIF-stripped), and the three answers. Never the
  voice or a place's coordinates.
- **Stripped on the way in:** photo EXIF/GPS, and no location API.
- **Browser storage is per origin.** The published artifact and a locally served copy have separate stores, which
  is why the export file is the real copy. Losing browser data loses nothing that was exported.
- **Never into the repo or the Archive.** Add `*.nooro-memory.json` and `nooro-memories-*.json` to `.gitignore` in
  the build change. The Archive entry for Nooro keeps the page only, never a memory. Demo memories for testing are
  invented, not real.
- **Unencrypted file, for now.** The export is plain JSON on the Founder's own disk. A passphrase-encrypted export
  (Web Crypto, AES-GCM) is an open decision below.

## 8. The Unreal port

The JSON is the contract, so both versions read the same file. In `unreal/SETUP.md` this belongs after P6
(underfoot finds and the Journal), once the chroma sand and the ghosts exist there. It would be a phase of its own,
after P8 (the creation engine), and is not added to SETUP.md until this design is approved.

- **Import:** a Blueprint-callable importer (Python Editor Script for the editor, a small C++ or JSON-Blueprint
  reader at runtime) with the same refusal rules: wrong `format` or unknown `version` → refused, nothing guessed.
  Memories live in the project's `Saved/Memories/` folder: never packaged, never in git, and added to BACKUP's
  work-folder list only if the Founder wants them backed up there (they are private).
- **Forms:**
  - chroma sand → a Niagara system reading the same target shapes;
  - scene layouts → spawned primitives sampled as Niagara targets;
  - the ghost skeleton (about 15 joints) → a light skeletal mesh driven by the same joint-angle clips, through
    Control Rig;
  - the hollows, cairns and hearths → PCG-placed meshes and materials.
- **Rules:** the rules table is ported as data (`rulesVersion`). A memory keeps its stored `form`, so the WebGL page
  and Unreal show the same thing.
- **Originals:** the photo becomes a transient texture for the private view only; the voice is playable only from
  the Journal view, matching the silent ghosts.
- **Coordinates:** `place.x/z` are in the WebGL page's metres; the importer maps them with the same axes as the
  heightmap (UE X = −z, UE Y = x).

## 9. What gets built, when approved

1. IndexedDB stores, the `nooro-memory` reader and writer, and export / import / share / forget / release.
2. The *Remember* panel (M), the cleaning steps, and the local signals.
3. The rules (v1) and placing.
4. Forms that exist now: grief hollow, underfoot finds (words, numbers). Hope cairn and hearth get simple first
   looks.
5. Ghost gestures and chroma scenes arrive with Bundles 3 and 2. Until then, those memories wait as a faint silver
   ripple at their spot that says *still forming* in the Journal.
6. The opt-in Claude step last, through the artifact's ask-Claude capability, with its per-memory consent.
7. A Codex law (*Memories*: the sand remembers what you give it, and forgets only when told) and an Ideas-panel
   switch and opacity for memory forms; a `.gitignore` line; the Archive entry refreshed.

## Still open

1. **The three soft questions:** acceptable as inputs under "always automatic", or should even those go (rules from
   content alone)?
2. **Encrypted export:** a passphrase on the exported file (lose the passphrase, lose the file), or plain JSON?
3. **What forgetting leaves:** nothing at all, or a faint trace (a ring of salt, after idea 18)?
4. **Size limits:** 60 s of voice, 1600 px photos, and a few items per memory: right, or tighter?
5. **Fading numbers:** a 90-day half-life, a 0.15 floor, +0.3 per visit.
6. **Video (v2):** when, and whether its frames become a moving scene.
