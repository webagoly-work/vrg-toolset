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

A button in the header opens the whole project as one scene (`src/view3d.js`: plain WebGL2, no library, about 1,150
lines). It is behind the same lock and goes away with it.

- **The cube:** a glass cube whose bed is a Gray-Scott field computed on the graphics card. Click the bed to wound it
  and watch it heal (experiment X4).
- **The body:** first an **arctic fox**, fully animal: one smooth surface melted from soft volumes, covered in grains,
  lit, with a breathing chest, a swaying brush and a turning head. After a while its heart beats four times, each
  stronger, and it bursts and snaps into forms of its own (orb, hex, knot, veil), then back to the fox.
- **Six tiles in the floor:** the lab's experiments, each running the lab's own module (cyclic waves, matter-conserving
  bodies, the turning law, the taxed turning law, the trail network with a wound now and then). Click one to look down on it.
- **The ring, the helix, the sky:** one hex cell per feature, one bead per step of the history, one point per term.
  Point at any of them for its name and sentence.
- Drag to turn, wheel or pinch to zoom, Escape to close. Three quality levels (26,000 to 150,000 grains in the body);
  phones start on the lowest. With reduced motion set, the scene holds still.

Checked only in headless Chromium with software rendering (about 8 frames a second there, which says nothing about a
real graphics card). **Not seen on a real screen or phone.** If the card cannot render to float textures, the bed
falls back to still dunes.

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
| `src/` | the page: `index.html`, `hex.css`, `app.js`, and the 3D view `view3d.js` |
| `serve.mjs` | a small local server for looking at a build |
| `test.mjs`, `browser.test.mjs`, `test-zip.mjs` | the checks |

Formats: `vrg-devview-vault` v1 (`vault.json`), `vrg-devview-data` v1 (inside the vault), `vrg-devview-features` v1.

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
