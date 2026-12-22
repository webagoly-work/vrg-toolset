# Hex/ground: the foundation

HEX built from the ground up, one folder per layer. The plan of all twelve layers: `docs/hex/FOUNDATION.md`. A layer never uses
anything above it.

## Layer 1, Matter (`matter/`)

Bytes, text, exact numbers, units, time, a permanent ID and a fingerprint for everything. Plain JavaScript modules, no packages, no build
step. The same files run in Node, Electron and an Android WebView from Chromium 80 up (by the syntax used; tested in Node 24 and Chromium 152).

| File | What it is |
|---|---|
| `SPEC.md` | the specification; enough to write the layer again in another language |
| `vectors.json` | the test vectors: what any implementation must answer |
| `units.json` | the unit table. After a change: `node tools/build-units.mjs` |
| `core/` | the reference implementation; start at `core/index.mjs` |
| `core/orders.mjs`, `core/order-*.mjs` | the sorting orders, a file for each; `orders.mjs` says how to add one |
| `core/needs.mjs`, `host/today.mjs` | what the layer needs from below, and where today's systems have it |
| `cli.mjs`, `calls.mjs` | the same without a screen |
| `core/unicode-data.mjs` | the character table of Unicode 17.0, made by `tools/build-unicode.mjs`; pinned, so do not update it |
| `test/`, `tools/bench.mjs` | tests; size and speed |

```js
import { text, number, unit, time, id, fingerprint, value, plain, typed } from './matter/core/index.mjs';
import host from './matter/host/today.mjs';

text.sort(['file10', 'file2'], 'hu-windows-1');                   // file2, file10; without a name the order is hu-1
number.write(number.multiply('49.90', 3));                       // '149.7', exactly
number.divide('100', 3, '0.01', 'half-away');                    // 33.33; without a step it refuses
unit.write(unit.convert('2.5 km', 'm'));                         // '2500 m'
time.resolve(host, '2026-12-22T10:46', 'Europe/Budapest');       // '2026-12-22T10:46:00+01:00[Europe/Budapest]'

const thing = { id: typed('id', id.make(host)), bought: typed('date', '2026-12-22'), price: number.of('1499.90') };
fingerprint.ofValue(thing);                                      // 'sha-256:…', the same on every device
plain.write(thing, { indent: 2 });                               // text a person can read; plain.read gives the same value back
```

On the command line (`help` lists everything):

```powershell
node Hex/ground/matter/cli.mjs unit.convert "2.5 km" m
```

**Four habits to keep.** Store the name of the order beside stored sort keys. Do not use `+` or `<` on a number from here: it stops with an error, on purpose; use `number.add` and `number.compare`.
Do not `JSON.stringify` a value: use `plain.write`. When something is refused, show `error.message` and `error.hint`; do not replace the answer with a guess.

**Before adding a unit, a kind or a hash method** read `SPEC.md` §7.1. A new unit row says `"since": 2`; `tools/build-units.mjs` refuses one that would touch stored values.
For a JSON file HEX did not write, use `plain.readForeign`.

Tests, about 10 seconds, the files side by side:

```powershell
node --test "Hex/ground/matter/test/*.test.mjs"
```
