# HexGround: report (2026-12-22)

Layer 1 of the foundation, **Matter**, works: bytes, text, numbers, units, time, a permanent ID and a fingerprint. It lives in
`Hex/ground/`, starts with a specification one can implement from paper, and has no dependency. Branch `claude/hex-ground-e81d35`.

**Built**

- `matter/SPEC.md`: the specification (12 sections), the standards with their exact versions, every choice with its alternatives.
- `matter/vectors.json`: 913 worked examples in 50 groups, `hex-matter-vectors` v1, usable from any language.
- `matter/core/`: the implementation, 24 plain JavaScript modules, 1,367 lines, 100 kB (35 kB gzipped); 18 kB of it is the character table.
- **Sorting as swappable orders** (added after the Founder's decision; next section).
- `matter/host/today.mjs`: the only file that knows today's computer (random bytes, clock, zone rules).
- `matter/cli.mjs`: every function as a command, plain text in and out, with an explanation for each refusal.

**Not built, on purpose:** storage, signatures, encryption, sync, search, guessing of typed
input (`1.234,5`). They belong to higher layers.

## After the independent proof (2026-12-22)

Mesa's proof (`docs/hex/reviews/L1-PROOF.md`, branch `dn/mesa`) had 13 findings. I checked each one that was to be fixed; all were right.
Nothing is stored yet, so forms were corrected under their present names. That ends when layer 2 stores its first value, at the latest on 2026-12-31 (`SPEC.md`, top).

| # | Finding | What was done |
|---|---|---|
| 1 | A later version could refuse or re-fingerprint stored values | `SPEC.md` §7.1: what version 1 accepts keeps its answer for ever. A new kind is never checked on reading, a new unit gets no plain ASCII second name, a new hash accepts any length. `test/later.test.mjs` builds a version 2 by these rules (nothing changes) and four that break one (all noticed) |
| 2 | The byte form names no version | The promise is written down; another rule set would begin with CBOR's tag 55799, which version 1 refuses |
| 3 | Sort keys depended on the host's Unicode | NFC and NFD now come from an own table, pinned to Unicode 17.0. Same as Node for every character and 150,000 random texts; all vectors pass with the host's function switched off |
| 4 | Rules missing in the text | All 23 guesses of the paper reader are now sentences; the ones that change a key are in the vectors |
| 5 | Windows and macOS orders differed from the real ones | ö or o with two marks, control characters and the macron follow the real systems. All 331 ready-made Latin letters have Windows' own weight. `ß æ œ ı ð þ ŋ` stay after `zs`, now said openly. Where Windows ignores capitals, small goes first (`jácint`, `Jácint`), as in AkH 12 |
| 6 | Two IDs for one old name | `id.derive` takes the NFC form: `é` from a Mac and from Windows give one ID |
| 7 | Size of IDs and fingerprints | Done on 2026-12-23, see below: 23 and 53 bytes. The 20 characters people see are the same |
| 8 | "Shortest decimal" was not one number | The nearest of the shortest, as every browser does. Confirmed: 45,004 of 100,000 doubles have several |
| 9 | Not every JSON file has a fingerprint | The sentence is corrected; `plain.readForeign` reads files HEX did not write, with `$schema` and `$ref` as ordinary keys |
| 10 | `sha256:` beside `sha-256:` | One spelling and one length for 21 known methods; capital hex digits are read |
| 11 | "As in Explorer" needs a Hungarian Windows | For the Founder; nothing changed |
| 12 | Smaller holes | Filled, with vectors. `1f`, `3f`, `df` are now `value.unsupported`; printed hyphens (U+2010, U+2011) are read in an ID |
| 13 | Two faults in the code | Fixed. The same fault with an escaped `\u0024` key was found and fixed too |

**Why finding 1 is solved by a rule and not by a fence.** Refusing every unknown name (Mesa's "cleanest") would mean an older HEX cannot open a document a newer one wrote.
Rewriting on reading changes fingerprints nobody touched. The rule costs one thing: a kind added later is checked where it is made, not where it is read.

**What changed for users of the layer:** the keys of `hu-windows-1` and `hu-macos-1` (delete any stored ones), IDs derived from names with accents typed as two characters,
and the refusals above. `hu-1` gives the same keys as before on 170,244 texts. Eight old vectors changed: seven for `hu-windows-1`, one for `hu-macos-1`.

**The shorter stored form (finding 7, the Founder's go of 2026-12-23).** The 20 characters stay as they are on screen and in the text form; only the bytes inside a value changed (`SPEC.md` §7, with
worked examples):

| | Before | Now | Inside |
|---|---|---|---|
| ID | 36 bytes | **23** | 12 bytes: 95 bits and a 0; the check character is worked out again |
| `sha-256` fingerprint | 93 bytes | **53** | the 32 bytes, without the method's name |
| other methods, `sha-256-128` | 65 bytes | **48** | the name and the bytes, so a later method never needs a new form |

The old form is refused with `value.not-canonical` and a message that says so. For 100,000 references it saves 1.3 MB. What it costs: more rules in every implementation, a hex dump no longer
shows the ID, and the check character does not guard the stored bytes (fingerprints do). Fingerprints of values that hold an ID or a fingerprint are different from before; 5 old vectors
changed for this and 24 are new.

## Sorting orders

`text.sortKey`, `text.compare` and `text.sort` take the name of an order. Without one they do exactly what they did: `hu-1`. An unknown name
is refused (`text.order`). Keys of two orders cannot be compared, so the name is stored beside them. Each order is one small file; the rules,
sources and known differences are in `SPEC.md` §3.4.

| Name | Mimics | file1, file2, file10 | How sure |
|---|---|---|---|
| `hu-1` (default) | Hungarian list order, as in browsers | file1, file10, file2 | as before; 170,244 keys the same as from the first version |
| `hu-windows-1` | Windows Explorer, Windows in Hungarian | file1, file2, file10 | **compared with Windows 10 itself:** 40,000 pairs in every test run, no difference |
| `hu-macos-1` | macOS Finder in Hungarian | file1, file2, file10 | **documents only, no Mac here.** No difference to ICU, the library beneath it, in 40,000 pairs in every test run; one published Finder list matches |
| `hu-linux-1` | `sort` and `ls` on Linux, `hu_HU` | file1, file10, file2 | **documents only, no Linux here.** No difference to a replay of glibc's own table and method in 100,000 pairs; published outputs match |
| `hu-akh-1` | Hungarian spelling rules, AkH 12 | file1, file10, file2 | the book's 48 examples of rules 14 d and 15 |
| `codepoint-1` | plain character order (C locale) | file1, file10, file2 | same as GNU `sort` with `LC_ALL=C` on 12,681 texts |

The main known differences:

- **Windows** treats names that differ only in capitals as equal; here the small letter goes first. It cuts numbers longer than 19 digits; here not.
- **macOS**: Apple's code may split a long letter (`cs`, `sz`) where two names first differ. That could not be tried without a Mac.
- **Linux** keeps `é` typed as one character apart from `e` with a separate accent; here they sort together.
- **AkH 12** says nothing about digits and most signs; there it follows `hu-1`.
- Outside ASCII, accented Latin letters and common signs (Greek, Cyrillic, emoji, also `ß` and `æ`) every order is fixed, but need not match the real system.

**A correction.** The first version of this report said Hungarian order counts spaces and hyphens "as Windows and browsers do". For Windows that
was wrong about the hyphen: Windows counts the space, but looks at a hyphen or apostrophe only when everything else is equal, so `co-op`
stands next to `coop`. Browsers count both, as `hu-1` does. `hu-1` was not changed; see To confirm.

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
6. Below it needs only `randomBytes`, `now`, `zoneOffset` and optionally `sha256`; from the language, BigInt.
7. In a stored value an ID takes 23 bytes and a `sha-256` fingerprint 53. In the program and in the text form both are the same text as before; only code that
   reads the bytes without `value.decode` sees a difference.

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
| Load the layer | 36 ms | |
| SHA-256 | 69 MB/s, up to 95 when idle | 313 MB/s |
| Write / read the byte form | 17 / 6 MB/s | |
| Read the text form | 10 MB/s | `JSON.parse` 106 MB/s |
| Decimal add / multiply | 2.0 / 4.2 million a second | |
| Unit conversion | 274,000 a second | |
| Make / read an ID | 167,000 / 297,000 a second | |
| Sort 1,000 Hungarian names | 13 ms (6 before the own character table) | |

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
& $node Hex/ground/matter/cli.mjs help
"file10","file2","file1" | & $node Hex/ground/matter/cli.mjs text.sort - hu-windows-1
& $node Hex/ground/matter/tools/bench.mjs
```

Results on 2026-12-23, after the shorter stored form (the browser run and the C# check are from 2026-12-22, before it):

- Tests: 45 of 45 pass. The browser test was left out this time, because it opens Electron. The desktop only uses the sorting of this layer, which did not change; its tests were not run again. Vectors: 913 of 913 right.
- The new stored form: the expected bytes in the vectors were put together by hand, not by the layer. 3,000 random IDs and 3,000 fingerprints come back unchanged,
  the old form is refused every time, and a changed bit never gives the same value.
- **Same in a browser:** a sandboxed Electron page (Chrome 152) gives the same as Node on every vector and on 3 random programs of 1,200 rounds.
- **The paper is enough:** a separate agent wrote the layer again in C#, from `SPEC.md` and `vectors.json` alone, without seeing this code.
  This was before the orders were added; Mesa's reader then did §3.3 and §3.4 from paper. The text as corrected now has not been read by a second person or agent.
  First run 661 of 673 right, all 673 after it learned four unclear points from the vectors. Those and its other doubtful spots were then
  clarified in the specification and 14 vectors were added. The unchanged C# got 686 of the 689; its three misses are points the text now
  states. The C# version was a trial and is not in the repo.
- That check also uncovered a fault in the ID reader, now fixed: it took `ı` for 1 and `ſ` for S, which other languages would refuse.
- Hungarian order: the same as the browsers' library (ICU) on every differing pair of 60,000 random ones.
- IDs: over 45,000 tried mistakes of one wrong character or two swapped ones, all caught.
- **Not tested:** an Android WebView, an old browser (only the syntax was kept to 2020), a really weak machine.

## Merge

- Only `Hex/ground/` and this report changed, on top of `5de884b8`, so no conflict is expected.
- `core/unicode-data.mjs` holds facts from the Unicode Character Database; its notice (Unicode License v3) stands in the file.
- `docs/hex/reviews/L1-PROOF.md`: its cases compare with the behaviour before the fixes, so some now print other results; that is expected.
- `test/orders.test.mjs` asks Windows through a small PowerShell script (`test/windows.ps1`); on other systems that one test is skipped.
- `docs/hex/FOUNDATION.md` still says "started" for layer 1. It is not in this session's folders, so HexTower updates it.
- The command-line tool has no START entry, for the same reason.
- A change to `units.json` needs `node Hex/ground/matter/tools/build-units.mjs`; a test fails if it was forgotten.

## To confirm

Decided by the Founder: the 20-character ID stays, `hu-1` stays the default order (2026-12-22), and IDs and fingerprints are stored as bytes (2026-12-23).

1. **The default and the hyphen.** The decision was for "Windows-style" sorting, but `hu-1` differs from Windows in two visible ways: it counts
   the hyphen at once, and it puts `file10` before `file2`. If lists should look as in Explorer, name `hu-windows-1`
   where people see them. `hu-1` is right if browser-like, character by character order was meant.
2. **The date of the freeze:** the first stored value of layer 2, at the latest 2026-12-31. I chose it; another date is one line in `SPEC.md`.
3. **A look on a Mac and on Linux** would settle the two orders that rest on documents.
4. **Money is in the unit table** (`HUF`, `EUR`, …) as units that never convert into each other. Exchange rates are data for a higher layer.
5. **UCUM's licence** allows use in software like this, but calls the permission revocable. Only the codes are used, not its table file.
6. **Read only in summary:** ISO 4217 and IEC 80000-6 are paid texts; their editions were checked, not their wording. The code `var` rests on
   common use, UCUM has none.
