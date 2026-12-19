# Ötlettér

One idea store for the VRG work, seen through several views. The plan and the Founder's decisions (OT-1 … OT-5) are in
[`docs/otlettar/PLAN.md`](../docs/otlettar/PLAN.md). This folder holds P0 and P1; the views (Tér, Vászon) come in P2 and P3.

| Folder | What it is |
|---|---|
| `legacy/otletter.html` | The Ötlettér prototype as it arrived (P0). Not changed; the core reads its body code in a test. |
| `timeline/` | The VRG idea timeline, copied from `notes/idea-timeline` and brought up to 2026-12-19: `data.js` (the rows), `build.js` (the MindMap layout), `heights.json` (measured bubble heights), `out/VRG_idea_timeline.mindmap.json` (open it in the VRG MindMap). |
| `core/otlettar-core.js` | The store (Ötlettár): format `vrg-otlettar` v1. Pure JS, no DOM; a page gets `window.Otlettar`, Node gets `require()`. |
| `core/test/` | `node --test Otletter/core/test/otlettar-core.test.js` |

## The timeline

```
node Otletter/timeline/build.js     # writes out/VRG_idea_timeline.mindmap.json and prints the checks
```

232 points in 16 lanes, 308 links. Every point dated after 2026-11-01 carries evidence: a commit hash (vrg-toolset unless a
repo name precedes it: `data-vault-lf`, `living-space3d`, `torony`, `vrg-share`), a doc path, a Dev Night state path or a
memory note (`mem:`). Where the record does not say why something happened, the row is a **Q** (open question) and waits for
the Founder's answer. Personal lines and client jobs are left out on purpose. `notes/idea-timeline` stays as it was on
2026-11-02.

## The store

```js
const O = require('./core/otlettar-core.js');
const s = O.readAny(json);            // a store, a prototype capsule or list, a MindMap map or a timeline dataset
O.readStore(obj);                     // only { format: 'vrg-otlettar', version: 1 }; anything else is refused
const i = O.addIdea(s, 'Egy új ötlet'); // stage 'seed'; its body comes from its text
O.setStage(s, i.id, 'idea');          // seed → idea → anchored → built; dormant and question on the side
O.addEvidence(s, i.id, 'commit', 'abc1234'); // anchored and built need evidence
O.link(s, a, b, 'feed');              // dev fork merge trig feed meth look, rel (always inferred), fuse
O.toMindMap(s).doc;                   // the timeline layout, the same as build.js gives
O.toCapsule(s);                       // the prototype's Időkapszula; O.packCapsule() makes its base64url text
```

`bodyOf(text, seed)` is the prototype's offline body (`helyiTest`) unchanged, so an idea looks the same here and in the
prototype. `seed` null is a freshly dropped text; a seed is the "Új test" re-roll.

## Private ideas and the PIN

An idea can be made private behind a **4- or 6-digit PIN** the Founder chooses (`setPin`, then `sealIdea`). Its text,
title, seeds, evidence, fate and tags are encrypted (AES-GCM, with a key made from the PIN by PBKDF2-SHA256, a random salt
per store and 310 000 rounds). Only its body form, its date, its stage and its lane stay readable, so it still floats in
the space as a veiled body. The PIN and the key are never saved. A private idea is never put into a capsule, an export,
a MindMap map, the timeline rows or the public feed (the Stack, a shared room, an artifact).

**What a short PIN protects, and what it does not.** A 4-digit PIN has 10 000 possible values, a 6-digit one a million.
The many rounds slow each guess down, but someone who has a **copy of the store file** can still try every PIN on their own
computer: a 4-digit PIN falls in minutes, a 6-digit one in hours to a day or two (faster with a graphics card). So the PIN keeps a private idea safe from a
glance at the screen, a shared screen, an accidental export and a capsule sent to someone. It does **not** keep it safe
from a person who has the store file and wants to break it. Keep the file where only you can reach it. A longer
passphrase can be added later for ideas that need more.

A forgotten PIN cannot be recovered: the sealed ideas stay sealed.
