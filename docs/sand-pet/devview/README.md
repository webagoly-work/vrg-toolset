# Sand pet: the developer view

A page that shows the Sand pet work as it stands: what is active, the two creations (the pet and the lab) to open and
download, the lab's own modules running in a window, the experiments, the history and the list of terms. Built
2026-12-24 by the companion session. **Not published yet:** publishing needs two steps on `main` (below).

## What it does

- **Opens as a void.** A black screen with the hex and six points. Each digit of the code lights one point; no number
  is shown and there are no words.
- **Everything behind the lock is encrypted** with a key made from the six-digit code (PBKDF2-SHA-256, 600,000
  rounds; AES-256-GCM). The published folder holds no readable data, pet, lab code or download. The code is in no file.
- **Locks itself** after 5 minutes without a hand on it, when the tab has been out of sight that long, when the page
  is left, or by the Lock button. Locking drops the code, the key and everything they opened.
- **Live.** Every minute it looks for a newer build. When one arrives it re-reads itself in place; a feature that has
  become active since is shown first, marked New, with a notice.
- **Downloads:** the pet (`sand-pet.html`), the lab (`sand-pet-lab.zip`), or both (`sand-pet-duo.zip`).
- **Hex suit throughout:** the tokens, chamfered panels, capsule buttons, caps labels and the one live colour of
  `Otletter/mindspace/themes/oltony-hex`; three faces (suit, graphite, CRT). No file is loaded from another site.

## The 3D view

A button in the header opens the whole project as one scene (`src/view3d.js` with `wheels.js`, `hand.js`, `patterns.js`, `learn.js`, `host.js`: plain WebGL2, no
library, about 3,000 lines). It is behind the same lock and goes away with it.

- **The plain scene (the default):** the room alone in a black void. Nothing is drawn beyond the plexi: no sky, no
  snow, no ground, no lab tiles, no ring, helix or term points, and no lens effects. `?scene=full` brings those back.
- **The office:** a quiet glass room on a grey, polished floor. Its plexi walls are there all the time and are seen
  only where the animal comes close to one: the sheet's sheen, its seams and rails, and the animal's mirror image
  behind it. (The image is drawn at the two higher quality levels, for sheets seen from their inner side.)
- **The fox:** the pet as a fully animal **arctic fox**. It opens as grains whirling in; within seconds the grains
  become flesh: a ray-marched body with fur, soft shadow, dark eyes with a light in them. It walks a round of the
  room on four legs that each step, slows to turn, stops at some places, looks at the pointer, blinks, hops from a
  stand. After a while its heart beats four times and it bursts into forms of its own (spiral, hex, bloom, knot,
  helix), then gathers into the fox again.
- **The tablet:** swipe up from the bottom edge (or press T) for a sheet of tinted glass with two attribute wheels.
  The wheel is our own "attribute matrix" from the Varler SUI Rings study (`Archive/files/sui-rings.html`), reworked
  so that the wheel itself is the slider: drag a point, drag anywhere on a wheel, or focus a point and use the arrows.
  Every axis runs 0 to 20 and 10 is the animal as made. Nothing is stored: a reload gives the animal as made.

  | Left: character, behaviour | changes | Right: movement, animation | changes |
  |---|---|---|---|
  | Curiosity | how far its head turns after what moves; whether an open hand draws it over | Pace | how fast it walks |
  | Alertness | how fast it turns to look, how often it blinks | Stride | floor covered by one turn of the legs |
  | Playfulness | how often it hops | Swing | how far each leg swings |
  | Calm | how long it stands when it stops | Lift | how high a foot comes off the floor |
  | Wanderlust | how many of its stops it walks past | Bounce | how much the body rides on its steps |
  | Boldness | how near the glass it walks | Tail | how widely the brush sways |

- **The hand:** the Hand button asks for a camera (the screen's side first; "Other camera" takes the far side) and
  tracks one hand with our Kézjel pipeline (`Mobile/web/kezjel/hands.js`: MediaPipe's Hand Landmarker). The hand
  stands in the room as bones and joints of light, and the glass and the floor answer it as they answer the fox.
  - **Open hand:** the fox looks at it and walks over (a fox of little curiosity keeps its round).
  - **Grip** (a fist or a pinch) beside the fox: it is taken up and goes where the hand goes; let go and it lands.
  - **One finger going round** near it: it turns on the spot, the same way round.
  - **Away** (the Away button, or F): the first-person view. The eye comes down to the animal's height just outside
    the glass, and the hand stands in front of it as in a first-person game, with a forearm from the bottom of the
    screen: where the hand is in the picture is where it is on the screen, and a hand pushed toward its camera reaches
    deeper into the room. Dragging still looks round. Without a camera it is simply the room seen from the floor.
  - The picture is read frame by frame in the page and is never stored or sent. The camera stops when the view
    closes or the page locks.
  - Published beside VRG Mobile, the tracker and its MediaPipe files come from the site itself
    (`../mobile/kezjel/`). Anywhere else the copy shipped with this view takes MediaPipe from its public addresses
    (cdn.jsdelivr.net and storage.googleapis.com), and says so on the screen. That is the one case in which this page
    asks another site for anything, and only after Hand is pressed.
- **Movement patterns** (the Learn button, or L): the learning mode. A short movement of the hand (up to 8 seconds) is
  recorded from the camera, or added from a file: one of our lab's recordings (`vrg-hand-recording` v1, the Kézjel
  lab's own format), a pack, or a film of a hand, which is run through the tracker. From each recording a pattern is
  drawn (`src/patterns.js`): the palm's path, how its speed rises and falls, its beat, how round it is, and its kind
  (circle, wave, stroke, hold).
  - **Move like this:** the fox walks the pattern's path, laid on the floor round the place it stands, in the
    pattern's own time (slowed to a walk).
  - **What the library teaches:** the middle value of how long the kept movements take to get going and to come to
    rest. Ticked, the fox starts and stops in those times in place of its own.
  - **Kept:** in this browser (IndexedDB), sealed with a key made from the page's code, so a locked page or another
    person at the device reads only ciphertext. A changed code cannot open what the old one sealed. The key is as
    weak as the six digits it is made from.
  - **Download all** gives one file, `vrg-movement-patterns` v1 (each move: its recording and its pattern), not
    sealed. That file is how the library reaches the Data Vault; nothing is sent anywhere by the page.
- **The host** (`src/host.js`): the fox as one compiled model, `vrg-host-model` v1, id `arctic-fox-p1`. The model is
  data, not code: body, twelve traits, six drives, seventeen reactions, nine behaviours, ten self-setting rules.
  - **Drives** (each 0 to 1, each returning to its rest by itself): energy, trust, arousal, interest, boredom, dizzy.
  - **Reactions** feed the drives from what it senses: walking tires; a fast hand close by startles; an open, quiet
    hand close by earns trust; being grabbed while wary costs trust; being turned makes dizzy; nothing happening bores.
  - **Behaviours:** patrol, rest, sleep, play, watch, come, away, steady, held. Each has a pull worked out from the
    drives and senses; the strongest takes over.
  - **Self-setting:** the drives re-set its traits each moment, on top of the wheels' values. Tired, it is slower and
    calmer; startled, quicker to look and less bold; bored, more playful. So the same hand meets a different animal:
    as made it looks, then comes; wary it goes to the far corner; a gentle hand that stays wins it over.
  - Nothing a drive does harms it, and no state is lost for good: thrown into the worst of every drive and left alone,
    it is back at rest within the hour (checked).
  - The tablet shows what it is doing and its six drives; **Host file** downloads the model with the wheels' values.
  - It has no chance in it: the same senses give the same animal. It does not learn across visits: a reload gives the
    animal as made. "Trust" and the rest are numbers that steer a choice, not feelings.
- **Palm away** (a button): the hand in the room turned as you see your own hand, the back of it toward you. What is
  nearer the camera is then farther from the viewer, and a hand pushed toward the camera goes away from you.
- **Kéz** (a button, or K): the hand's own view, apart from the pet (`src/kez.js`). The room stops drawing while it is up.
  - **The node map:** the hand's 21 points and bones, numbered, the wrist and fingertips named, always in the middle of
    the screen and always one size, wherever the hand is in the camera's picture.
  - **Moving drawings round it:** specks that drift past when the hand moves, arcs round the palm that a circling
    finger takes with it, a fading line behind each fingertip, a spark when thumb and index meet. They are a list:
    `kez.addEffect((g, s) => …)` adds one, drawn each frame with the hand's state.
  - **Scan hand** (`src/scan.js`): the second level, from up to three sides. Pressed, it asks for one flat side, then
    the other, then the hand edge-on with the thumb toward the camera. It tells the side from the tracker's 3D points
    and takes each picture by itself when that side is shown open and still for a moment. A side that does not come
    within 25 seconds is passed over, and "Finish scan" stops with the sides taken so far; one side is enough.
  - **What a side gives:** skin is told from background by colour, each of the 15 finger bones is measured across,
    the palm is measured across, and the border is traced. Flat sides give a finger's width; the edge-on side gives
    its thickness (one value for each joint row, since edge-on the fingers hide one another).
  - **The merged scan** is a `vrg-hand-scan` v2: widths (the mean of the flat sides), thicknesses, the palm's
    half-width and half-thickness, bone lengths in metres, how far the two flat sides agree, and each side's own
    border and pose. It says which of width and thickness was measured and which only estimated. A one-side
    scan (v1) is still read.
  - **Skin:** with a scan, the hand is drawn as one outlined shape that follows the live pose. Each finger is an oval
    tube, so the same hand turned edge-on is drawn thinner. The hand in the pet's room takes the scanned width.
  - **Save scan / Load scan:** the scan as a file. It is also kept sealed in the browser, like the movements.
  - It needs an open hand, fingers apart, before a background of another colour, and says so when it cannot measure.
- **Live** (a button): one device shows its hand to others that have the page open.
  - **Share this hand** gives an eight-sign pairing code. On another device, type it under **Watch**. The watcher sees
    the hand in the room and in Kéz, as if it were its own camera's.
  - **What is sent:** the hand's 21 points, about 20 times a second, sealed in the page (AES-GCM, key made from the
    code). Never the camera's picture. A red chip stays up for as long as anything is being sent or shown.
  - **The relay** (`../relay/`, a Cloudflare Worker named `sandpet-relay`) passes the sealed bytes on and keeps
    nothing. It knows a hash of the code, not the code, and cannot read the points. One sender and four watchers a room.
  - **Remembered devices:** after a pairing by code, each side can press "Remember this pairing". The sender hands the
    watcher a long secret and its own name inside the sealed channel; both keep it, sealed in the browser. After that
    either device can share to, or watch, the other at one press, with no code. "Forget" drops it.
  - **Two ways in, one channel:** a pairing method only has to produce a secret; the typed code and the remembered
    device are two such methods, and the channel behind them is the same (`src/live.js`: `join({ relay, code, role })`).
    A third (a link, a picture code) would be another small function, not a change to the channel.
  - The promise "nothing is sent anywhere" no longer holds while Live is on. It is off until a button is pressed.
  - The pairing code is 40 bits. Someone who records the sealed traffic could try codes against it; it is meant to
    keep a relay and a passer-by out, not a determined attacker. A remembered device's secret is 130 bits.
- **On a phone's Home screen:** the page has an install manifest and icons (`manifest.webmanifest`, `icon-*.png`), so a
  browser's "Add to Home screen" gives it its own icon and opens it without the address bar.
- **Six tiles outside the room:** the lab's experiments, each running the lab's own module. Click one to look down on it.
- **The ring, the helix, the sky:** one hex cell per feature, one bead per step of the history, one point per term.
- Drag to turn, wheel or pinch to zoom, T for the tablet, F for the away view, Escape to close (the tablet first). Three quality levels; phones start on the
  lowest, which keeps the fox as grains. With reduced motion set, the scene holds still.

**How far it is checked**

- Only in headless Chromium with a software renderer. There the grain fox runs at about 13 frames a second and the
  flesh fox takes seconds a frame, which says nothing about a real graphics card. **Not seen on a real screen or phone.**
- The flesh fox's shader is long. It is built in the background where the browser allows it, and the fox stays
  grains until it is ready (or for good, if a device cannot build it). How long that takes on real devices is not known.
- **The hand was never tried with a camera or a real hand.** The reading of a hand (open, grip, pointing, circling)
  and what the fox does with it are checked with our synthetic hands (`Mobile/gesture/synth.js`) put in by a test hook.
  The camera path was run only as far as "no camera to be had", which it reports without breaking.
- **The learning mode was tried with synthetic recordings only.** Recording from a camera and reading a film were not run: there was no camera and no tracker here.
- **The host's numbers are first guesses.** Its rates and pulls were set by hand and checked against situations I wrote (alone for an hour; a trusting, wary, startled, tired fox meeting the same hand). Nobody has yet watched it for long with a real hand.
- **The three-side scan was tried only on made-up pictures** (skin-coloured shapes of a known width and thickness on a plain ground, turned palm, back and edge-on), where it gets both to within a fifth. The one-side scan has run on a real hand; the three-side one has not. Edge-on, a real tracker is less sure of its points than these made-up hands are.
- **Live was run between pages on one machine through a stand-in relay** with the Worker's rules, and the Worker's own rules against stand-in sockets. The Worker on Cloudflare is deployed (its code matches the file byte for byte) but was not reached from the session that wrote it: its network does not allow the host. Two real devices through the real relay have not been tried.
- The burst and the forms after the fox (spiral, bloom, helix) were seen in passing, not looked at one by one.

## What the lock is and is not

It keeps the page closed to anyone who lands on it, and it means the published copy cannot be read without the code.
It is not strong protection:

- **Six digits are a million possibilities.** Someone who downloads the encrypted files can try them all on their own
  machine: days on one processor core, far less on a graphics card. The wait after a wrong code only slows typing on the page.
- **The repository is public** (checked through the GitHub API on 2026-12-24, although `CLAUDE.md` calls it private).
  Everything the page shows can be read there without any code. The lock protects this page, not the work.
- For real protection: a private repository with a private Pages site (a paid GitHub plan), or a longer passphrase.

## Files

| File | What |
|---|---|
| `build.mjs` | builds the site: history from git, experiments from the lab's README, term counts, the archives, the vault |
| `features.json` | the rows under Now (`vrg-devview-features` v1). **Add or change a row when a feature activates.** |
| `terms.txt` | the term list, one term a line; the build counts where each appears in the work |
| `src/` | the page: `index.html`, `hex.css`, `app.js`, and the 3D view: `view3d.js`, `wheels.js` (the attribute wheel), `hand.js` (the hand), `patterns.js` and `learn.js` (movement patterns), `host.js` (the host model and its engine), `kez.js` (the hand's own view), `scan.js` (the hand scan), `live.js` (the sealed live channel) |
| `serve.mjs` | a small local server for looking at a build |
| `relay.json` | where the live relay is (`vrg-devview-live` v1); the build copies it to the site as `live.json` |
| `test.mjs`, `browser.test.mjs`, `test-zip.mjs`, `test-hand.mjs`, `test-relay.mjs` | the checks |

Formats: `vrg-devview-vault` v1 (`vault.json`), `vrg-devview-data` v1 (inside the vault), `vrg-devview-features` v1, `vrg-movement-patterns` v1 (the learning mode's pack; it carries `vrg-hand-recording` v1 recordings), `vrg-host-model` v1 (the compiled host), `vrg-hand-scan` v1 and v2 (a scanned hand: one side, or several merged).

## Commands

```bash
DEVVIEW_CODE=123456 node docs/sand-pet/devview/build.mjs /tmp/devview   # build (the code is yours to choose)
node docs/sand-pet/devview/serve.mjs /tmp/devview                        # look at it: http://127.0.0.1:8131/
node docs/sand-pet/devview/test.mjs                                      # build checks (seconds)
node docs/sand-pet/devview/browser.test.mjs                              # the page in a browser (about a minute)
```

The page needs http or https; opened as a file the browser's crypto does not work. `?idle=20` shortens the idle time
(it can never lengthen it); `?q=low`, `mid` or `high` sets the 3D view's quality.

## Keeping it live

The page changes by itself when the site is rebuilt. Three things feed it:

1. **Automatic:** the history (git), the experiments (the lab's `README.md` table), the figures, the term counts, the downloads.
2. **By hand, one line each:** a new feature goes into `features.json`; a new term into `terms.txt`.
3. `test.mjs` fails when a feature has no day, a label is over two words, or a term appears nowhere in the work.

## Publishing on GitHub Pages

The repository has one Pages site, deployed by `.github/workflows/mobile-web.yml` from `main` (VRG Mobile lives at
`/mobile/`). The developer view goes beside it at `https://webagoly-work.github.io/vrg-toolset/sandpet/`.

1. **Choose the code** and save it as a repository secret named `DEVVIEW_CODE`
   (GitHub: Settings, Secrets and variables, Actions, New repository secret). Nobody else needs to know it.
2. **Merge this branch into `main`**, then add to `mobile-web.yml`:
   - under `on.push.paths`: `'SandPet/**'`, `'docs/sand-pet/**'`, `'docs/research/sand-pet-lab/**'`
   - in the deploy job's "Build the site" step, after the `mkdir`:
     ```yaml
          if [ -n "$DEVVIEW_CODE" ]; then node docs/sand-pet/devview/build.mjs _site/sandpet; fi
     ```
     with, on that step:
     ```yaml
        env:
          DEVVIEW_CODE: ${{ secrets.DEVVIEW_CODE }}
     ```
   The checkout there already has `fetch-depth: 0`, which the history needs.

Without the secret the step is skipped and the rest of the site deploys as before. To change the code, change the
secret and re-run the workflow; an open page notices and asks again.

## Not done

- Not published; not run on a real phone.
- The fonts differ from the Hex board: the repository vendors Barlow Condensed in one weight (600) and not
  Barlow itself, so titles are heavier than the board's 300 and running text is Inter.
- The pet shown is whatever `SandPet/sand-pet.html` the build finds; on this branch that is the build session's state of 2026-12-23.
