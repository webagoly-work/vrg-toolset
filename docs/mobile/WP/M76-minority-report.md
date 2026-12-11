# M76 · Minority Report, read as engineering: a gesture vocabulary we can use

**Asked by the Founder (2026-12-11):** take the opening scene of *Minority Report* (2002), where the detective sorts
precog footage on a transparent screen with lit gloves, as if it were real technology. Reverse-engineer its gesture
vocabulary and find the consistent, intuitive motions worth using. The Founder's own example: the dial in the film is
turned by **a ring held with three outstretched fingers**.

**Sources and their limits.** This is written from memory of the film and of public accounts of how it was made,
not from a frame-by-frame study. Where the film is described, read it as "what the scene conveys". The design
history is well documented: the interface was designed for the film by **John Underkoffler** (then at the MIT Media
Lab) as a working language, not as decoration. He later built it for real as **g-speak** at Oblong Industries:
gloves with markers, tracked by cameras around a room. That lineage matters here: the vocabulary was meant to be
learnable and consistent from the start, so it is worth reading as a design.

**What is built from this (tester, tab Minority):** the detectors below run on the same hand as everything else and
raise `mr:*` events. The `Minority Report szókincs` training pack measures them, and the thresholds are in the
registry (`mr.*`), so `analyze.js` can tune them like any other.

## 1. What the scene's system actually needed

Treat the set as a product and list its parts:

| Part in the film | What it does as engineering | What we have instead |
|---|---|---|
| Gloves with lit fingertips (three fingers each) | **Identity and visibility** of the thumb, index and middle tips at all times: no guessing which blob is which finger, no loss when a finger hides behind the palm | One phone camera and MediaPipe's 21-point hand model: identity for free, but a finger behind the palm is *estimated* |
| Large curved glass wall, user standing | Big, slow arm movements; plenty of room; the eyes far from the hands | A phone standing low in front of the keyboard, hands over the desk, small movements, fingertips often pointing **into** the lens |
| An operator who has trained on it | A fixed, practised vocabulary; no discovery needed | A user who must learn it: the vocabulary must be few, consistent and self-explaining |
| A "clutch" (the gloves go live when he raises them and moves with intent) | Nothing happens by accident between commands | Our wake / attention gates, and a pose that starts each manipulation |

The gloves solve a problem we cannot ignore: **with three marked fingertips, every gesture in the film is built from
thumb, index and middle only.** Ring and little finger never carry meaning. That is a strong, usable constraint. Our
tracker sees all five, but the ring and little finger are the least reliable and the most often hidden. So the same
rule is good for us: meaning lives in thumb, index and middle; ring and little finger only say "curled" or "open".

## 2. The vocabulary, reverse-engineered

Read the scene as a set of verbs acting on media items (clips, stills, a timeline) in a 3D space in front of the user.
The verbs fall into six families, and each family keeps one physical metaphor.

### 2.1 Turn: the ring dial (the Founder's example)

**Film:** a circular control is grasped with three outstretched fingers, as if holding the rim of a ring or a jar
lid, and turned to scrub or adjust.

**Principle:** rotation about the forearm's axis is the one movement the hand does precisely, and holding a *ring*
(not pinching a point) makes it unambiguous: the grip itself says "I am holding a dial".

**Measurable proxy:** the tips of thumb, index and middle sit on a circle. Their three pairwise distances are
**similar** (an equilateral-ish triangle), **neither touching nor far apart** (0.33–1.0 × palm width), index and
middle mostly straight, ring and little finger curled. Turning is the knuckle-line roll the Tekerő tab already
measures.

**Why it beats our first knob grip (the claw):**

| Grip | Separated from the three-finger pinch? | Separated from a relaxed open hand? | Fingers used |
|---|---|---|---|
| Claw (four fingers half bent) | yes | **weakly** (a relaxed hand is often a mild claw) | all four |
| **Ring3** | yes: in a pinch the tips *touch* | yes: needs ring and little finger curled | thumb, index, middle |

In the synthetic hand: ring3 tips 0.41–0.46 × palm apart, three-finger pinch 0.11–0.13, claw index–middle 0.21. The
gaps are wide.

**Tester:** `GRIPS` has **Gyűrűfogás (Minority Report)** on the Tekerő tab; the Minority tab counts `mr:ring3` when
the grip starts. Thresholds `mr.ring.min / max / eq / out / curl`.

### 2.1b Turn the big one: the outer dial round the hand (from a still the Founder sent, 2026-12-11)

**Film:** in the still, the left hand faces the screen with the **thumb, index and middle outstretched**, index and
middle opened into a V, ring and little finger curled. A large **segmented ring** (a thick band broken into arcs,
with a thin inner circle) is centred on the palm and encloses the whole hand; the three fingertips are lit where
they meet it. The hand turns like a steering wheel and the ring turns with it.

**How it differs from 2.1:** there the fingertips *hold* a small ring in front of the hand; here the open hand
*is inside* a big ring. The hand shape is different (fingers straight and spread, not bent round a rim) and so is
the axis: the palm faces the screen and the hand turns about the camera's axis, not the forearm's.

**Proxy:** index, middle and thumb straight (> `mr.dial.out`), ring and little curled (< `mr.dial.curl`), the thumb
tip far from the index tip (> `mr.dial.thumb` × palm, which keeps it apart from the ring grip and the pinches),
and index and middle fanned apart by more than `mr.dial.spread` degrees. On the synthetic hand it is never
confused with the ring grip.

**Measure:** the knuckle line shrinks to a point when the palm faces the camera, so the dial uses a new roll
measure, **Ujjhegyek a tenyér körül** (`rtip`): the image angle of the index + middle fingertips round the palm
centre. On the synthetic hand it follows the turn 1:1 (twist 0 → 40 → 75° reads 0 → 40 → 74°). It is also listed
on the Tekerő tab beside the other measures.

**Tester:** its own controller in the Minority module (grab = the shape held for `knob.grab`, release = lost for
`knob.release`), turning the same value as the Tekerő tab's knob; while it holds, that knob stands aside. Events:
`mr:dial` (grab), `mr:dial+` / `mr:dial-` (release, with degrees, peak speed, duration and value). The stage draws
the film's ring: a dashed outline while the shape is only seen, then a four-arc band that grows in, turns with the
hand and fades on release, a fixed inner scale with the value arc, and lit fingertips with spokes to the band.
Edzés → Minority has two tasks for it (right, left).

### 2.2 Point and fire: the hammer

**Film:** selection follows where the index points. Committing is a small, separate movement, not a lunge at the
target.

**Principle:** separate **aim** from **trigger**. Our pinch click moves the index tip while it is aiming, so the cursor
jumps at the very moment of the click. A thumb that drops onto the side of the index (a pistol's hammer) leaves the
index still.

**Proxy:** index straight, middle / ring / little curled; the thumb up (tip far from the index PIP, > 0.55 × palm),
then down onto it (< 0.30). **Event:** `mr:pistol`. This is the same movement as the "thumb on the index side" click
method, with the arming pose added, which is what makes it safe.

### 2.3 Push the space: palm to the screen

**Film:** an open palm facing the screen moves items further in or brings them forward; a raised palm stops things.

**Principle:** the palm-out hand is the body's own "this thing, there" gesture. Moving it along the line of sight is
depth; holding it still is "stop".

**Proxy:** pose OPEN and the back-of-hand normal facing the camera (orientation `cam`). Depth comes from the hand's
apparent size (the log of the knuckle span). This is the most reliable depth cue we have, because a whole open hand
is large and well tracked. **Events:**

- `mr:push`: nearer, a size change above `mr.push` within `mr.push.win`.
- `mr:pull`: further.
- `mr:halt`: still for `mr.halt` ms.

### 2.4 Grab, carry, release, throw

**Film:** an item is grabbed (the hand closes on it), carried, and either put down or flung off to the side to
dismiss it.

**Principle:** **momentum carries meaning.** The same release means "place" when slow and "throw away" when fast. It
is the most intuitive verb in the film, and it needs no menu.

**Proxy:** OPEN → FIST starts a grab; release (FIST → OPEN) within `mr.throw.win` of a speed above `mr.throw`
image-widths/s = `mr:throw→ / ← / ↑ / ↓`; slower = `mr:place`.

### 2.5 The edge of the hand is time

**Film:** footage is shuttled back and forth along a timeline with lateral sweeps.

**Principle:** **orientation picks the axis.** A flat hand sweeping is "move the page"; the same sweep with the hand
on its edge (palm sideways) is "move in time". It is the same family rule as our sidebar pull (Szókincs → Tájolás):
the facing when a gesture starts decides what it means.

**Proxy:** OPEN with the palm sideways (orientation `side`); every `mr.scrub.step` of horizontal travel is one step:
`mr:scrub+` / `mr:scrub-`. Continuous, with a visible playhead.

### 2.6 Two hands are size and frame

**Film:** two hands span an item to scale it, and the thumbs and index fingers of both hands frame a region.

**Principle:** **the distance between the hands is a size.** Nothing is more direct for zoom or crop.

**Proxy:**

- **Frame:** both hands in an L (index and thumb out, the rest curled) = `mr:frame`, with the rectangle between them.
- **Zoom:** both hands pinched; the distance between the pinch points changes by a factor of `mr.zoom` = `mr:zoom+`
  or `mr:zoom-`.

This needs the tracker to look for two hands (the **Két kéz** module), which costs frame rate. It is off by default.

## 3. Rules that make it consistent

What the film's vocabulary teaches, stated as rules for ours:

1. **Every manipulation starts with a grip (a clutch).** Ring = turn, fist = carry, pinch = point-drag, both hands =
   size. No grip, no manipulation. This is what keeps ordinary hand movement from triggering anything.
2. **One physical metaphor per family.** Turn like a dial, push like a pane, throw like an object, scrub like tape.
   If a gesture needs explaining, it is in the wrong family.
3. **Orientation selects the axis, not a new gesture.** Flat = space, edge = time, palm-out = depth. This doubles the
   vocabulary without new shapes to learn.
4. **Speed and time are parameters, not separate gestures.** Slow release = place, fast = throw; slow swipe = one
   step, fast = five (the Mozdulatok tab already measures this).
5. **Meaning lives in thumb, index and middle.** Ring and little finger only say curled or open.
6. **Continuous feedback, always.** The film's screen always shows what the hand is holding. Ours: the border lamp,
   the corner badge, the ring, the playhead and the drawn hand.
7. **Rest is zero.** A hand lying on the desk, typing or holding a cup produces nothing. This is measured, not hoped
   for: the `Nyugalmi próba` pack and the `none` tasks in every pack.

## 4. Where the film is wrong for us (ergonomics)

- **Arms up hurts.** Standing with raised arms tires the shoulders within minutes (the "gorilla arm" problem every
  wall-sized gesture system meets). Our set-up helps: the forearm can stay on the desk. So **scale every film
  gesture down to wrist and finger amplitude**: a throw is a 5–10 cm flick, a push is a few centimetres towards the
  lens.
- **Big sweeps leave the camera's view.** A phone's front camera sees a small volume close to it. Gestures must
  happen within about 15–40 cm of the lens, in front of it.
- **Two hands are expensive.** Twice the tracking cost, and the second hand usually belongs on the keyboard. Keep the
  two-hand verbs for size and frame only, and switch them on per task.
- **No gloves means estimated fingers.** A finger hidden behind the palm is guessed. So prefer gestures whose key
  fingers face the camera: the ring grip (tips forward) and palm-out pushes are good, a fist's inside is not.
- **The film has no "nothing happened" problem.** The actor always meant every move; a real user does not. That is
  why rules 1 and 7 come first.

## 5. How to test it

- **Tester → Minority:** live lamps and counts for every `mr:*` verb; the tab plays its own demo, including the two
  synthetic hands.
- **Tester → Edzés → Minority Report szókincs:** 14 tasks (ring grip, ring turn, the outer dial right and left, pistol, push, pull, halt, throw, scrub
  both ways, frame, zoom, and a "talk with your hands" rest). Download the session and run
  `node Mobile/gesture/analyze.js <session.json>`; it sweeps the `mr.*` thresholds and writes round 2.
- **Bindings (Beállítások → Kiosztás):** the defaults map `mr:throw*` = dismiss, `mr:push` = zoom in, `mr:halt` = pause,
  `mr:pistol` = select, `mr:scrub*` = timeline step, `mr:zoom*` = zoom, `mr:frame` = crop. They only flash on the
  stage today; K3 makes them real.

## 6. Open questions

- **Ring grip vs claw as the default knob grip.** It depends on which survives the rest tasks with fewer false grabs.
  Measure both in the Tekerő pack before deciding (a candidate D- decision once real sessions exist).
- **Two-hand cost on the phone.** Whether two-hand tracking holds 20+ fps on the target phone is a K2 measurement.
- **Not built yet:** two-hand rotate (the angle of the line between two pinches), and "conducting" (continuous rate
  control from hand speed, the film's most cinematic and least precise verb).
