# nooro-night, part 02/7: land-ca (attempt 1)

The land as one cellular automaton, stage 1: the simple whole-land view of section 3 of
`docs/research/2026-12-09_cellular-automata.md`, built as `nooro/land/` on 2026-12-10. Worktree
`.claude/worktrees/nooro-night-builder`, branch `wt/nooro-night-builder`. No earlier part is needed by this one.

## What was built

| Commit | What |
|---|---|
| `a1ac2fa9` | `nooro/land/rules.js`: the CA rules, one module for the CPU (Node) and the GPU (its GLSL). `nooro/land/test.js`: the rules tested on the CPU. |
| `8f6ef2b9` | `nooro/land/index.html`: the page (512 × 512 WebGL2 CA in ping-pong RGBA32I textures, drawn top-down in night ink, starlight silver and ember; wind, strength, sand supply, pace, seed, run/pause, step, reset, keys). `build.js` copies `rules.js` into the page so it stays one offline file. `verify.js` drives the page headless and checks the GPU field equals the CPU field cell for cell. Default lift rate set to 0.2 so dunes show in seconds. |
| `fce6d49b` | `nooro/land/README.md`; the CA note's first step points at stage 1. |
| (this commit) | This report, the browser run's two screenshots (`docs/night-review/nooro/shots/land-*.jpg`), question 3. |

Every commit carries the rebuilt Akashic Records (`node nooro/records/build.js`, `--check` current: 34 files).

**The rule.** Werner's slab model (1995) moves one random slab at a time; a fragment shader updates every cell at
once, so I restated it as a gather that cannot lose or invent sand: slabs in flight are a per-cell count that moves by
one integer hop vector per step (a translation of the torus, so no two senders ever hit one cell); a cell in the
15° lee shadow catches all of it, elsewhere one slab drops with Werner's 0.6 (sand) / 0.4 (bare); a sand cell outside
the shadow lifts one slab with probability 0.2. Avalanching to the 33° repose angle works on disjoint neighbour pairs
(a Margolus-style partition, 8 sub-passes per cycle); every move lowers the sum of squared heights, so settling always
ends. All randomness is one integer hash and all thresholds are integers worked out in JS, so **the GPU and the CPU
agree bit for bit**, which the browser check proves. Bedrock is fixed in stage 1; chroma, moisture, attention, ash and
life are named, documented stubs (`LAYERS`, `STUBS` in `rules.js`, the table in the README). Nothing links to the page.

Before I built the page I checked the rule on the CPU with throwaway PNG renders (128 × 128, outside the repo): flat
sand at supply 12 grows dune ridges, at 30 transverse dunes, at 6 it slowly gathers into a heap, which is how Werner's
model behaves. The defaults (supply 12, hop 5, lift 0.2) grow transverse and crescent dunes over the bedrock relief in
about 4 seconds at pace 8 (about 500 steps a second on this laptop's GPU).

Nooro's rules: one offline file, no libraries, no network but the realm's two fonts (tested); K is not bound (tested
in the browser: K does nothing); `prefers-reduced-motion` starts it paused and turns off the sparks; no code copied,
sources cited in `rules.js` and the README.

## How it was tested

Baseline: `node nooro/land/test.js` did not exist (this part creates it); `node nooro/records/build.js --check` was
current (28 files). After the work:

`node nooro/land/test.js` (exit 0):

```
PASS repose 33 deg at 0.1 slab: edge drop 6, corner drop 9  [[6,9]]
PASS wind east, hop 5 -> hop vector (5,0)  [[5,0]]
PASS shadow thresholds grow with distance (15 deg = 2.68 slabs per cell)  [[2,5,8,10]]
PASS wind 90 deg (down the map), hop 3 -> (0,3)  [[0,3]]
PASS probability thresholds are uint32
PASS hash is roughly uniform (25% threshold hits 23-27%)  [0.2485]
PASS hash is a pure function
PASS init: the same seed gives the same land
PASS init: another seed gives another land
PASS init: mean sand is about the supply (12 slabs)  [10.07]
PASS init: no carry, no negative cells
PASS init: an odd grid is refused
PASS mass (sand + carry) conserved over 300 steps, wind 0 deg  [{"mass":21557,"worstDrift":0}]
PASS no negative sand or carry, bedrock untouched, wind 0 deg
PASS mass (sand + carry) conserved over 300 steps, wind 37 deg  [{"mass":21557,"worstDrift":0}]
PASS no negative sand or carry, bedrock untouched, wind 37 deg
PASS mass (sand + carry) conserved over 300 steps, wind 90 deg  [{"mass":21557,"worstDrift":0}]
PASS no negative sand or carry, bedrock untouched, wind 90 deg
PASS mass (sand + carry) conserved over 300 steps, wind 200 deg  [{"mass":21557,"worstDrift":0}]
PASS no negative sand or carry, bedrock untouched, wind 200 deg
PASS mass (sand + carry) conserved over 300 steps, wind 315 deg  [{"mass":21557,"worstDrift":0}]
PASS no negative sand or carry, bedrock untouched, wind 315 deg
PASS settling ends  [{"cycles":9}]
PASS after settling no sand slope is steeper than the repose angle  [{"before":207,"after":0}]
PASS settling conserves mass
PASS a column settles into a steep cone: peak near the centre, flank falls in steps of at most 6  [[0,4,10,16,22,27,33,39,43,42,38,32,27,21,15,9,3]]
PASS a bare bedrock cliff does not count as a slope to settle
PASS pairMove: never moves more sand than the high cell has
PASS 512 x 512, 6 steps: the same seed gives the same field  [2590 ms for three runs]
PASS 512 x 512, 6 steps: another seed gives another field
PASS 512 x 512: sand is lifted and in flight after 6 steps  [{"rock":5416486,"sand":3804888,"carry":66460,"mass":3871348,"bare":31,"maxSand":33,"cells":262144}]
PASS wind east moves the heap east, not north or south  [{"dx":36,"dy":0}]
PASS in the lee shadow every arriving slab drops, nothing is lifted  [[5,0]]
PASS outside the shadow sand is lifted (pErode 1) and nothing drops (pSand 0)  [[1,1]]
PASS the other layers are named stubs: chroma, moisture, attention, ash, life  [["chroma","moisture","attention","ash","life"]]
PASS a stub step changes nothing
PASS every layer is documented (holds, rule, carries)
PASS the page carries the current rules.js (else: node nooro/land/build.js)
PASS the page asks the network for nothing but the realm's fonts  [[]]
PASS the page loads no other script file
PASS the page binds no K (it belongs to the Akashic Records)
PASS the page respects prefers-reduced-motion

all checks pass
```

`node nooro/land/verify.js` (headless Chrome over the GPU, exit 0):

```
PASS the page starts: WebGL2 and the integer textures work  []
PASS the rules are inlined and name the five sleeping layers
PASS GPU = CPU after 40 steps, cell for cell (seed=7)  [{"diff":0,"first":-1,"gpuMass":2856906,"cpuMass":2856906,"inFlight":73536}]
PASS GPU = CPU after 30 steps, cell for cell (seed=123&wind=137&hop=7&supply=25)  [{"diff":0,"first":-1,"gpuMass":6131796,"cpuMass":6131796,"inFlight":85592}]
PASS it runs on its own (steps advance)  [{"steps":2064}]
PASS mass is kept while it runs  [{"start":2856906,"now":2856906}]
PASS 1280 px: the land sits beside the panel, not under it  [[473,356,663]]
PASS it draws a lit land, not a black screen  [{"brightness":30}]
PASS Space pauses  [[2272,2272]]
PASS S takes one step
PASS Right turns the wind 15 degrees
PASS K is left alone (it belongs to the Akashic Records)
PASS R resets to step 0
PASS 390 px: the panel fits the window and clears the title  [{"panel":[16,356,508,828],"title":62,"land":[106,465,359],"w":390,"h":844}]
PASS 390 px: the land sits between the title and the panel, at least 300 px wide  [[106,465,359]]
PASS no console errors or exceptions  [[]]

all checks pass
```

Also: `node nooro/land/build.js --check` → page rules current; `node nooro/records/build.js --check` → records current;
`node nooro/records/verify.js --shots <temp>` → 36/36 (the records now hold the land files too, so part 01's check was
run again; its tracked screenshots were left alone).

Screenshots: `docs/night-review/nooro/shots/land-1-running.jpg` (1280 × 800, step ~2000) and `land-2-390px.jpg`.

## What is left

- The other five layers (the next parts take chroma); the `reserved` int in each cell is free for the first of them.
- Wind variability for star and linear dunes (question 3 below), and later the wind as the meaning field.
- Barchans want sparse sand and long runs; a faster pace or a zoomed smaller grid may show them better.
- Feeding the sand and bedrock layers to the Unreal heightmap (`nooro/unreal/make-heightmap.js`) and the raymarcher:
  not started; section 3's "one simulation, three renderers".
- A link from the realm, the START registry or the Kapu: left out on purpose ("link it from nothing yet").

## Questions asked

3. *What drives the wind next?* A: keep one steady wind until the attention layer wakes, then let attention steer it
   (default, taken); B: add a wind-variability control now for star and linear dunes.

Git notes: the commits carry the identity `nooro-night builder` per command (`git -c user.name=… -c user.email=…`), as
part 01 did; the global git config has no identity on this laptop. A `git stash` to split one commit was refused by
the permission layer, so the lift-rate tuning went into the page's commit (it was made for the page).
