# HexGround: report (2026-12-22)

Layer 1 of the foundation, **Matter**, works: bytes, text, numbers, units, time, a permanent ID and a fingerprint. It lives in
`Hex/ground/`, starts with a specification one can implement from paper, and has no dependency. Branch `claude/hex-ground-e81d35`.

**Built**

- `matter/SPEC.md`: the specification (12 sections), the standards with their exact versions, every choice with its alternatives.
- `matter/vectors.json`: 689 worked examples in 47 groups, `hex-matter-vectors` v1, usable from any language.
- `matter/core/`: the implementation, 16 plain JavaScript modules, 975 lines, 66 kB (21 kB gzipped).
- `matter/host/today.mjs`: the only file that knows today's computer (random bytes, clock, zone rules).
- `matter/cli.mjs`: every function as a command, plain text in and out, with an explanation for each refusal.

**Not built, on purpose:** storage, signatures, encryption, sync, search, natural-number sorting ("2" before "10"), guessing of typed
input (`1.234,5`). They belong to higher layers.

## The choices

| Question | Choice | Why, and what was left |
|---|---|---|
| One byte form | A strict part of CBOR (RFC 8949 §4.2.1), no floats | An open standard with readers in every language. JSON has no bytes and no exact number; an own format would need its own tools |
| Text form | JSON with `{"$date":"…"}` for the typed values | Any editor opens it. It reads back to the same value and the same fingerprint |
| Byte order | Most significant byte first | CBOR, hashes and networks all do so; bytes then sort like the numbers |
| Numbers | Exact decimals, 34 digits; rounding is always asked for by name | 0.1 + 0.2 is 0.3. A silent rounding rule is how cents go missing |
| Text | Strict UTF-8, stored as it was typed; compared after NFC | Changing stored text would break fingerprints and other people's file names |
| Units | 124 units with UCUM codes; kinds never mix | W, V·A and var have the same size but adding them is an error on a bill and in a calculation |
| Time | Five separate types: date, instant, local, zoned, uncertain (EDTF) | "About 1987" and "10:00 next May in Budapest" are not instants. A wrong clock is reported, never corrected silently |
| ID | 95 random bits, 20 characters, 1 of them a check | Made offline, typeable (no I, L, O, U). Catches every single wrong character and every swap of two |
| Fingerprint | `sha-256:<hex>` | The algorithm's name travels along, so a later one can stand beside it |

An ID says *which* thing it is and never changes. A fingerprint says *what is in it* and changes with every edit.

SHA-256 is written out in `core/sha256.mjs`, because a host may lack one. It equals the official NIST examples and Node's own for every
length from 0 to 399 bytes. There is no own encryption.

## What layer 2 can rely on

1. The same value gives the same bytes and the same fingerprint, in every engine tested, and in any later implementation that passes the vectors.
2. What was read back is equal to what was written. A second spelling of the same value is refused, not accepted quietly.
3. A type or unit unknown to this version is carried unchanged, so old software does not damage newer data.
4. IDs need no network and no central counter. `id.derive(source, oldId)` always gives the same new ID for the same old one.
5. Every refusal is a `MatterError` with a stable code (`unit.kind`, `time.gap`, …), never a silent repair.
6. Below it needs only `randomBytes`, `now`, `zoneOffset` and optionally `sha256`; from the language, BigInt and Unicode NFC/NFD.

Limits to plan for: nesting at most 64 deep; a value is encoded in memory in one piece, so large files are hashed as bytes and not put
into a value; an instant has no guarantee of order between two devices.

## What the repo does today

Nothing here was changed. "Move" says how it could be done later without breaking old files.

| What | Where | Fits? | Move |
|---|---|---|---|
| IDs from time + counter | `Otletter/core/otlettar-core.js:132`; Inventory `lists.js:11`, `profiles.js:9`, `projects.js:8` | Partly: two devices in the same millisecond can clash | Keep the old ID as it is, add `id.derive(source, oldId)` |
| IDs from time + `Math.random` | `Otletter/app/js/registry.js:56`, `shared/circle/circle-core.js:163`, Planner `src/10-lamps.js:29` | Partly: clash unlikely, no typing check | Same |
| `VRG-0001` numbers | `Inventory/data/vrg-id-registry.json` | Good for people, but one central counter | Keep as a label next to the ID |
| Counters inside one document | MindMap, Sketcher, `Hex/desktop` `layout.mjs:39` | Yes, they stay inside the document | None needed |
| SHA-256 in hex | CoreRef, Mobile, Firmware, Dashboard | Yes, same digest | Put `sha-256:` in front |
| Short SHA-1 | Browser jobs, CodeCity companion, `Hex/stack`, `prompt.mjs:38` of the Hex connector | As a cache key only | Leave |
| Sorted-key JSON for signatures | `Hub/src/js/60-access.js:11`, CodeCity `10-model.js:81` | Own form, float numbers | Old signed lists stay on it; use the byte form at the next signing |
| ISO time texts | nearly everywhere | Yes, same as `instant` | None needed; trailing zeros drop out |
| `toISOString().slice(0,10)` as "today" | Inventory `exporters.js:105`, `pricecheck.js:16`; `Hex/stack` `pipeline.js:147`, `strings.js:144`, `jobs.js:98`; Planner `08o-cpr.js:116` | **No**: it is the UTC day, so just after midnight in Hungary it says yesterday | `time.zonedAt(instant, zone)` and its date part |
| Money in floats | Inventory | Nearly: gross price was right for all 2,000,000 net prices tried; `Math.round(unit*qty*100)/100` was off by 0.01 in 4,716 of 100,000 lines | `number.multiply`, then a named rounding |
| Lengths in mm floats | Planner geometry | Yes, for drawing | Leave; convert at the bill of materials |
| Units as names | `tomeg_kg`, `_huf`, `egyseg: 'db'` or `'fm'` | Readable, not checked | `db` → `{pcs}`, `fm` → `m` |
| Hungarian sorting | `localeCompare(…, 'hu')` in Inventory, Planner, Hex | Yes on screen | `text.sortKey` where the order must be the same for ever |
| `{format, version}` | Hex files, `.vplan.json` | Yes | None. A `hex-document` gets a fingerprint through `plain.read`, unless a key starts with `$` |

## Size and speed

Measured with `tools/bench.mjs` on this PC (i5-10400F, Node 24.18) while other work was running.

| | This PC | Host's own, for comparison |
|---|---|---|
| Load the layer | 24 ms | |
| SHA-256 | 69 MB/s, up to 95 when idle | 313 MB/s |
| Write / read the byte form | 17 / 6 MB/s | |
| Read the text form | 10 MB/s | `JSON.parse` 106 MB/s |
| Decimal add / multiply | 2.0 / 4.2 million a second | |
| Unit conversion | 274,000 a second | |
| Make / read an ID | 167,000 / 297,000 a second | |
| Sort 1,000 Hungarian names | 6 ms | |

A weak machine, taken as 5 to 10 times slower (an estimate, none was measured): small documents and lists stay unnoticeable. Two things
would be felt: the fingerprint of a 1 GB file, 1.5 to 2.5 minutes with the own hash, so the host should lend its own; and documents of
many megabytes in the text form, where the byte form or smaller pieces help.

## Verify

From the repo root, in PowerShell:

```powershell
$node = "C:\VRG-rescue\VRG\Full\tools\node\node.exe"
& $node --test "Hex/ground/matter/test/*.test.mjs"
& $node Hex/ground/matter/cli.mjs test
& $node Hex/ground/matter/cli.mjs unit.convert "2.5 kW" W
& $node Hex/ground/matter/tools/bench.mjs
```

Results on 2026-12-22:

- Tests: 34 of 34 pass, in 10 to 15 seconds. Vectors: 689 of 689 right.
- **Same in a browser:** a sandboxed Electron page (Chrome 152) gives the same as Node on every vector and on 3 random programs of 1,200 rounds.
- **The paper is enough:** a separate agent wrote the layer again in C#, from `SPEC.md` and `vectors.json` alone, without seeing this code.
  First run 661 of 673 right, all 673 after it learned four unclear points from the vectors. Those and its other doubtful spots were then
  clarified in the specification and 14 vectors were added. The unchanged C# got 686 of the 689; its three misses are points the text now
  states. The C# version was a trial and is not in the repo.
- That check also uncovered a fault in the ID reader, now fixed: it took `ı` for 1 and `ſ` for S, which other languages would refuse.
- Hungarian order: the same as Windows' and browsers' library (ICU) on every differing pair of 60,000 random ones.
- IDs: over 45,000 tried mistakes of one wrong character or two swapped ones, all caught.
- **Not tested:** an Android WebView, an old browser (only the syntax was kept to 2020), a really weak machine.

## Merge

- Only new files: `Hex/ground/` and this report. Nothing existing was changed, so no conflict is expected.
- `docs/hex/FOUNDATION.md` still says "started" for layer 1. It is not in this session's folders, so HexTower updates it.
- The command-line tool has no START entry, for the same reason.
- A change to `units.json` needs `node Hex/ground/matter/tools/build-units.mjs`; a test fails if it was forgotten.

## To confirm

1. **The ID's look:** 20 characters in five groups of four. Shorter would be easier to type, but clashes would no longer be
   practically impossible. This and the byte form are the two things that cannot be changed cheaply later.
2. **Hungarian order counts spaces and hyphens**, as Windows and browsers do. The spelling rules (AkH 12, rule 14 d) ignore them. This
   suits lists of parts and files; a dictionary would want the other.
3. **Money is in the unit table** (`HUF`, `EUR`, …) as units that never convert into each other. Exchange rates are data for a higher layer.
4. **UCUM's licence** allows use in software like this, but calls the permission revocable. Only the codes are used, not its table file.
5. **Read only in summary:** ISO 4217 and IEC 80000-6 are paid texts; their editions were checked, not their wording. The code `var` rests on
   common use, UCUM has none.
