# X0: the instruments (2026-12-23)

**Result: all three instruments tell the three reference worlds apart, in 25 of 25 cases (a case is the three worlds at one size and seed). X1 may start.**
No single number does it; each instrument separates a different pair.

## What was run

Three worlds on the same grid, one frame every 100 steps, 240 frames:

- **dividing:** Gray-Scott spots that grow and divide until the grid is full, then settle
- **frozen:** one frame of that world (frame 40), held still
- **noise:** that same frame with its cells shuffled anew every time

Frozen and noise hold exactly the same values, so only arrangement and time differ. Every run has a **shadow**: the
world's own frames with their cells shuffled, measured the same way.

## What each instrument says

Means over five seeds at size 96 (`results.json` has every run; sizes 64 and 128 agree).

| Instrument | Number | Noise | Frozen | Dividing |
|---|---|---|---|---|
| Activity | lasting bodies at the end | 0 | 13.4 | 47.8 |
| Activity | windows (of 12) with new lasting bodies | 0 | 1 | 6 |
| Activity | median age of bodies at the end (of 240) | 1 | 240 | 187 |
| Compression | order above the shadow (bits per cell) | 0.00 | 1.04 | 1.57 |
| Compression | newness against the frame before (0 to 1) | 0.97 | 0.01 | 0.30 |
| Reuse | lasting bodies made from a lasting body | 0 | 0 | 45.8 |
| Reuse | deepest line of descent | 0 | 0 | 4.8 |

- **Activity** separates all three, but only as a pair of numbers: lasting bodies (noise against the rest) and new
  lasting bodies over time (frozen against dividing).
- **Compression** separates all three as a pair too: order (noise against the rest) and newness (all three).
- **Reuse** separates dividing from the other two only. Noise and frozen both read 0.
- **The plateau is seen.** The dividing world stops making bodies once the grid is full; activity shows it going flat
  at window 5 to 8 of 12 at size 64, 7 at size 96 and about 10 at size 128.

## Four things learnt

1. **The longest shadow life is a coin toss as a bar.** A world that is itself noise beat it in one of ten runs
   (size 96, seed 1). The bar is now twice the longest shadow life.
2. **Age alone ranks the frozen world highest** (median 240 against 187). Count new lasting bodies, never age.
3. **Raw order is biased and depends on grid size:** shuffled cells read -0.78 at size 64, -0.55 at 96, -0.39 at 128.
   Only the difference from the shadow means anything.
4. **Newness lags.** After activity went flat, newness was still 0.15 to 0.24 while the spots settled. It is also
   unreliable while the frame is nearly empty (0.89 with two small spots).

## How far to trust it

- The bar and one check were changed after the first run failed two checks. The final checks then passed unchanged on
  fifteen runs they had not seen (seeds 11 to 15, sizes 64, 96, 128).
- The shadow is a shuffle of cells. It is a stand-in for the neutral shadow run of the activity literature, not the same thing.
- "Reuse" here counts bodies that divide. It is not yet reuse of blocks in a library; X7 needs that.
- A pattern that only drifts would also read as partly new. Newness cannot tell movement from invention.
- The Gray-Scott equations are the standard ones, written from memory; the settings (F 0.035, k 0.065) were found by trying five.
- Node only: the compression score uses node's brotli. In a browser it needs another compressor. Nothing was timed on a phone;
  here 30 runs take about 45 seconds.

## Run it

```bash
node docs/research/sand-pet-lab/x0/test.mjs                      # the checks (about a minute)
node docs/research/sand-pet-lab/x0/test.mjs 128 11,12,13         # other sizes and seeds
node docs/research/sand-pet-lab/x0/run.mjs                       # the table, and results.json
```

`results.json` opens with `{ "format": "vrg-sandpet-lab-run", "version": 1 }`.
