# M76 · Gestures in films, series, games and products: what we can take

A companion to [M76-minority-report.md](M76-minority-report.md). Asked by the Founder on 2026-12-12: other visual
media where characters control things with their hands, as inspiration for the Kézjel vocabulary. Sources were
looked up on the web on 2026-12-12 (listed at the end); where a description comes from memory of the film and not
from a source, it says so. Each entry ends with what it gives us and where it stands in the tester.

## Films and series

### Iron Man 1–3, The Avengers (Tony Stark's workshop)
Interfaces by Perception; Robert Downey Jr. worked on the Iron Man 3 gesture language with John Underkoffler, the
Minority Report designer. Documented gestures: a **forehanded swipe clears unwanted designs**, **pinching or bringing
the hands together shrinks** a model (molecules in Iron Man 2), a projection is grabbed and moved, and design parts
"fly around the lab" when the armour is drafted. From memory: spreading the hands opens an exploded view of a part,
and a wadded-up design is thrown into a bin.
- **For us:** dismiss = a backhand / forehand swipe (exists: `motion:Söprés`, `mr:throw`). **Explode / collapse with
  two hands spreading or closing** is new: the two-hand board already measures the distance; an "explode" event at a
  fast spread is a small addition. Crumple-and-throw = fist + throw (`mr:throw`).

### Minority Report (2002)
Analysed in its own document. Built: ring grip, outer dial, pistol, push / pull / halt, grab and throw, scrub, frame,
two-hand zoom.

### Doctor Strange (2016) and Multiverse of Madness (2022)
Spellcasting choreographed by a finger-tutting dancer (JayFunk; Julian Daniels for the sequel): spells are **built
from interlocking geometric finger poses** rather than one wave. The Eye of Agamotto: **both hands make a diamond and
spread apart to open it**, then the hand turns **like a saucer / jog wheel to scrub time** forwards and back
(sci-fi interfaces analysis).
- **For us:** the jog wheel is our knob and film dial, used as a **time scrubber** (Felvétel replay could take it).
  "Open with a two-hand shape, then operate" = an **arming gesture** that cannot happen by accident (a two-hand
  diamond: index tips and thumb tips touching). The tutting idea = **pose sequences** (see Naruto).

### Avatar (2009)
Graphics by Cantina Creative (Neurolab, Ops Center). The scientist **drags a brain scan off the big screen onto a
hand-held tablet**, relaxed, pausing midway: a copy from one display to another.
- **For us, and the most VRG-shaped idea here:** **grab on one screen, release on another**. The phone and the PC are
  already paired (relay, Képernyő): a grab gesture over the PC's content, carried towards the phone, drops it on the
  phone, and back. Fits D-198's unified controller and M77.

### Johnny Mnemonic (1995)
Documented: Takahashi **dismisses a videophone call with an angry backhanded swipe**. From memory: Johnny works
cyberspace with data gloves, reaching and pulling.
- **For us:** the backhand = "no / dismiss / hang up", already covered by the swipe; worth binding to *decline* in
  K6 (phone self-control: decline a call without touching the phone).

### The Expanse
Interfaces were built to be real for the actors; clean blue with orange / green accents. From memory (no source
found): content is **flicked from a hand terminal onto a wall screen**.
- **For us:** the same "throw to the other screen" as Avatar: a throw towards the camera = send to the PC.

### Ender's Game (2013)
No source on the command-room gestures turned up. From memory: Ender **conducts** fleets with both arms, selecting
groups and sweeping them into formations.
- **For us:** two-hand **lasso selection** (the Minority frame) followed by a sweep = move the selection.

### Sword Art Online (anime)
The game menu is summoned with a **two-finger downward swipe** (shown in the first season; recreated in VR fan
games, one with a sweeping two-finger swipe, another with an index pointed and moved down / up to open / close).
- **For us:** a **summon gesture** for a menu = index + middle out, swept down. Distinct from our two-finger scroll
  only by speed: a fast sweep summons, a slow slide scrolls. A good candidate for the K6 overlay's menu.

### Naruto (anime) and its hand seals
Twelve zodiac seals done in **sequences**; the sequence casts the technique. Many hobby projects recognise them from
a webcam (YOLO / YOLOX-Nano models, MediaPipe + Teachable Machine in the browser); one notes that frames **between**
seals blur and mis-classify.
- **For us:** **pose combos** (A → B → C within a time window) as named macros, like our flick combos but with poses;
  skip the transition frames by requiring each pose to hold ~150 ms. Useful for rare, deliberate commands (lock the
  PC, start a recording) that must never fire by chance.

## Products (real, shipping or shipped)

### Google Project Soli (ATAP; in the Pixel 4)
Radar, not a camera, but its **virtual tools** are the best-documented micro-gesture vocabulary: a **button** (tap
thumb and index together), a **dial** (rub the thumb along the index), a **slider** (pull in the air), **scroll**
(thumb swiped along the side of the closed index). The feedback is the fingers touching each other: no gorilla arm,
no air without feedback.
- **For us:** these suit the desk and fingertips-at-the-lens set-ups best of anything here. Built: the button (thumb
  on the index's side, `clk.thumb`). **New: the thumb-along-index dial and slider**: the thumb tip's position along
  the index from its knuckle to its tip, 0..1, as a continuous value (volume, brush size, zoom). A camera sees it when
  the hand's side faces the lens.

### Apple Watch double tap
Index and thumb tapped together **twice** = the primary action. The watch reads wrist motion and blood flow; it works
only while the screen is awake, and Apple advises doing it standing or sitting still.
- **For us:** a **double pinch** as "confirm / primary action", gated by attention or wake, as Apple gates it by the
  awake screen. The engine's pinch already has timing; a double pinch inside ~400 ms is a small addition.

### Apple Vision Pro (from memory; the search returned nothing)
Look at a thing, pinch with the hand resting in the lap. Gaze chooses, the pinch commits; the hand never has to rise.
- **For us:** the attention tab gives a coarse gaze (phone / monitor / away); **look + pinch** = act on the screen you
  look at, the routing idea already written for K6.

## The common rules (what the media agree on)

1. **Dismiss is a sweep of the back of the hand** (Iron Man, Johnny Mnemonic, Minority Report).
2. **Turning is a wrist on a wheel** (Minority Report's rings, Doctor Strange's Eye, Soli's dial).
3. **Size is two hands apart / together** (Iron Man, Minority Report, the board).
4. **A rare command starts with a deliberate shape or sequence** (Doctor Strange's diamond, Naruto's seals, SAO's
   summon): never a single casual movement.
5. **Moving content between screens is grab → carry → release** (Avatar, The Expanse): the gesture for our phone ↔ PC.
6. **The best real products keep the hand low and let fingers touch fingers** (Soli, Apple Watch, Vision Pro): feedback
   from your own skin, no raised arm. This backs the desk preset.

## Candidates for the tester (not built)

| Idea | From | Size |
|---|---|---|
| Thumb-along-index dial / slider (0..1) | Soli | small |
| Double pinch = confirm | Apple Watch | small |
| Two-finger fast sweep down = summon a menu | SAO | small |
| Two-hand spread fast = explode view; close = collapse | Iron Man | small (on the board) |
| Pose sequences as named macros, each pose held ~150 ms | Naruto, Doctor Strange | medium |
| Two-hand diamond = arm a rare command | Doctor Strange | small |
| Grab on the PC, release on the phone (and back) | Avatar, The Expanse | large: needs the relay (K2+, M77) |
| Jog-wheel scrub of a recording | Doctor Strange | small (Felvétel) |

## Sources

- Smashing Magazine, "What Sci-Fi Tells Interaction Designers About Gestural Interfaces" (2013): https://www.smashingmagazine.com/2013/03/sci-fi-interaction-designers-gestural-interfaces/
- Motion Picture Association, "From Minority Report to Iron Man, the Genesis of Gesture Technology": https://www.motionpictures.org/2013/05/from-minority-report-to-iron-man-the-genesis-of-gesture-technology/
- Engadget, "He made Tom Cruise forget the mouse": https://www.engadget.com/2015-05-15-he-made-tom-cruise-forget-the-mouse-now-its-our-turn.html
- The Awl, "How 'Minority Report' Trapped Us In A World Of Bad Interfaces": https://www.theawl.com/2013/02/how-minority-report-trapped-us-in-a-world-of-bad-interfaces/
- Rosenfeld Media, Shedroff & Noessel, *Make It So*: https://rosenfeldmedia.com/?p=187487
- Sci-fi interfaces, Iron Man: https://scifiinterfaces.com/tag/iron-man/ · Eye of Agamotto: https://scifiinterfaces.com/tag/eye-of-agamotto/
- Gizmodo, "The making of Iron Man 2's interfaces": https://gizmodo.com/the-making-of-tony-starks-incredible-interfaces-5578966
- Design Observer, "Iron Man: the screen behind the screen": https://designobserver.com/iron-man-the-screen-behind-the-screen/
- Gizmodo, "Meet the man behind Doctor Strange's spellcasting": https://gizmodo.com/meet-the-man-behind-doctor-stranges-spellcasting-1788581070
- SYFY, Multiverse of Madness hand movements: https://syfy.com/syfy-wire/doctor-strange-multiverse-of-madness-magical-hand-movements-explained
- HUDs+GUIs, "The Design of Avatar UI": https://www.hudsandguis.com/2011/01/16/the-design-of-avatar/ · Cantina Creative: https://cantinacreative.com/film/avatar2
- HUDs+GUIs, "The Expanse UI Design": https://www.hudsandguis.com/home/2021/theexpanse
- Road to VR, SAO menu recreated on Quest Pro: https://www.roadtovr.com/?p=113257
- Hackster, Naruto hand signs: https://www.hackster.io/news/lucas-fernando-builds-a-computer-vision-model-for-one-task-spotting-naruto-hand-signs-933eb0829d76 · Kazuhito00/NARUTO-HandSignDetection: https://raw.githubusercontent.com/Kazuhito00/NARUTO-HandSignDetection/main/README_EN.md · ben-tiki/naruto-handseal-recognition: https://github.com/ben-tiki/naruto-handseal-recognition
- TechCrunch, Soli: https://techcrunch.com/2015/05/29/ataps-soli-radar-based-gesture-control-could-be-the-perfect-wearable-interface/ · Business Insider: https://businessinsider.in/Google-new-finger-control-technology-is-straight-out-of-a-science-fiction-movie/articleshow/47476575.cms
- Apple Newsroom, Apple Watch double tap: https://www.apple.com/newsroom/2023/10/apple-watch-double-tap-gesture-now-available-with-watchos-10-1 · Apple Support: https://support.apple.com/en-afri/108413
